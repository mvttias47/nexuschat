// app/api/bot/route.ts
import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

const supabase = createClient(supabaseUrl, supabaseKey)

function normalizar(text: string) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^a-z0-9\s]/g, ' ')
}

function tokens(text: string) {
  return normalizar(text)
    .split(/\s+/)
    .filter((t) => t.length > 2)
}

function coincidenciaPalabras(pregunta: string, mensaje: string) {
  const msgTokens = new Set(tokens(mensaje))
  const faqTokens = tokens(pregunta)

  if (faqTokens.length === 0) return 0

  let match = 0
  for (const t of faqTokens) {
    if (msgTokens.has(t)) match++
  }

  return match / faqTokens.length
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const mensaje: string = (body?.mensaje || '').toString()

    if (!mensaje.trim()) {
      return NextResponse.json(
        { respuesta: 'No entendí el mensaje.' },
        { status: 400 }
      )
    }

    const mensajeNorm = normalizar(mensaje)

    // 1) Buscar primero en FAQs activas
    const { data: faqs, error: faqError } = await supabase
      .from('faqs')
      .select('pregunta,respuesta,activo')
      .eq('activo', true)

    if (faqError) {
      console.error('Error FAQs', faqError)
    }

    let mejorFaq: { pregunta: string; respuesta: string } | null = null
    let mejorScore = 0

    if (faqs && faqs.length > 0) {
      for (const f of faqs as any[]) {
        const score = coincidenciaPalabras(f.pregunta, mensaje)
        if (score > mejorScore) {
          mejorScore = score
          mejorFaq = { pregunta: f.pregunta, respuesta: f.respuesta }
        }
      }
    }

    // si el match es suficientemente bueno, responde con la FAQ
    if (mejorFaq && mejorScore >= 0.5) {
      return NextResponse.json({ respuesta: mejorFaq.respuesta })
    }

    // 2) Lógica de menú / productos
    const preguntaMenu =
      mensajeNorm.includes('menu') ||
      mensajeNorm.includes('menú') ||
      mensajeNorm.includes('carta')

    const { data: productos, error: prodError } = await supabase
      .from('productos')
      .select('nombre,descripcion,precio,disponible')
      .order('nombre')

    if (prodError) {
      console.error('Error productos', prodError)
    }

    // Si pregunta por "menú", devolvemos listado
    if (preguntaMenu && productos && productos.length > 0) {
      const disponibles = (productos as any[]).filter((p) => p.disponible)
      const lista =
        disponibles.length > 0 ? disponibles : (productos as any[])

      const textoLista = lista
        .map((p) => {
          const precio = Number(p.precio || 0).toLocaleString('es-CL', {
            minimumFractionDigits: 0,
          })
          return `• ${p.nombre} - $${precio}${
            p.disponible ? '' : ' (no disponible)'
          }`
        })
        .join('\n')

      const respuesta = `Este es el menú que tenemos hoy:\n\n${textoLista}\n\nSi quieres, pregúntame por el precio o disponibilidad de un producto específico.`
      return NextResponse.json({ respuesta })
    }

    // 3) Preguntas sobre un producto específico
    if (productos && productos.length > 0) {
      let mejorProducto: any | null = null
      let mejorMatchProd = 0

      for (const p of productos as any[]) {
        const nombreNorm = normalizar(p.nombre)
        const palabrasProd = tokens(nombreNorm)
        const score = coincidenciaPalabras(nombreNorm, mensaje)

        const incluyeNombre = palabrasProd.some((w) =>
          mensajeNorm.includes(w)
        )

        const finalScore = incluyeNombre ? score + 0.2 : score // pequeño boost

        if (finalScore > mejorMatchProd) {
          mejorMatchProd = finalScore
          mejorProducto = p
        }
      }

      if (mejorProducto && mejorMatchProd >= 0.4) {
        const precio = Number(mejorProducto.precio || 0).toLocaleString(
          'es-CL',
          { minimumFractionDigits: 0 }
        )
        const disponibleTexto = mejorProducto.disponible
          ? 'Sí, está disponible.'
          : 'En este momento NO está disponible.'

        const descripcion = mejorProducto.descripcion
          ? mejorProducto.descripcion
          : ''

        const respuesta =
          `El *${mejorProducto.nombre}* vale $${precio}. ` +
          `${disponibleTexto}${
            descripcion ? ` Detalle: ${descripcion}.` : ''
          }`

        return NextResponse.json({ respuesta })
      }
    }

    // 4) Si no matchea nada, intenta FAQ con umbral más bajo
    if (mejorFaq && mejorScore >= 0.25) {
      const respuesta =
        mejorFaq.respuesta +
        '\n\n(Respuesta basada en nuestra base de conocimiento).'
      return NextResponse.json({ respuesta })
    }

    // 5) Respuesta genérica
    const fallback =
      'No estoy seguro de la respuesta a esa pregunta.\n' +
      'Puedes preguntarme por el horario, el menú de hoy o el precio de algún producto del menú.'

    return NextResponse.json({ respuesta: fallback })
  } catch (err) {
    console.error('Error en /api/bot', err)
    return NextResponse.json(
      {
        respuesta:
          'Hubo un error al procesar el mensaje. Intenta nuevamente en unos segundos.',
      },
      { status: 500 }
    )
  }
}
