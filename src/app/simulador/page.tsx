import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabaseClient'

// --------- Helpers de texto ---------

function normalizar(t: string): string {
  return t
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9ñ\s]/g, ' ')
}

// --------- Respuestas de MENÚ ---------

function armarListaMenu(productos: any[]): string {
  if (!productos || productos.length === 0) {
    return 'Por ahora no tengo productos registrados en el menú de la base de datos.'
  }

  const disponibles = productos.filter((p) => p.disponible)
  const base = disponibles.length > 0 ? disponibles : productos
  const lista = base.slice(0, 8)

  const lineas = lista.map((p) => {
    const precioNum = Number(p.precio)
    const precio =
      !isNaN(precioNum) && p.precio !== null
        ? `$${precioNum.toLocaleString('es-CL')}`
        : ''
    const desc = p.descripcion ? ` — ${p.descripcion}` : ''
    return `• ${p.nombre}${precio ? ` (${precio})` : ''}${desc}`
  })

  return (
    'Este es el menú que tengo registrado hoy:\n\n' +
    lineas.join('\n') +
    '\n\nSi quieres, pregúntame por un producto específico para saber su precio o disponibilidad.'
  )
}

function respuestaSobreProducto(
  norm: string,
  producto: any
): string | null {
  const nombre = producto.nombre || ''
  const nombreNorm = normalizar(nombre)

  if (!norm.includes(nombreNorm.split(' ')[0] || '')) {
    return null
  }

  const preguntaPrecio =
    norm.includes('precio') ||
    norm.includes('vale') ||
    norm.includes('cuesta') ||
    norm.includes('sale') ||
    norm.includes('cuanto')

  const preguntaDisp =
    norm.includes('disponible') ||
    norm.includes('disponibles') ||
    norm.includes('hay') ||
    norm.includes('queda') ||
    norm.includes('quedan') ||
    norm.includes('stock')

  const precioNum = Number(producto.precio)
  const precio =
    !isNaN(precioNum) && producto.precio !== null
      ? `$${precioNum.toLocaleString('es-CL')}`
      : ''
  const disponible = !!producto.disponible
  const desc = producto.descripcion ? ` ${producto.descripcion}` : ''

  if (preguntaPrecio && preguntaDisp) {
    return `${nombre} ${
      disponible ? 'sí está disponible' : 'por ahora no está disponible'
    }${precio ? ` y su precio es ${precio}` : ''}.${desc}`
  }

  if (preguntaPrecio) {
    if (!precio) {
      return `Aún no tengo registrado el precio de ${nombre}, pero puedes consultarlo directamente en el local.`
    }
    return `El precio de ${nombre} es ${precio}.${desc}`
  }

  if (preguntaDisp) {
    if (disponible) {
      return `${nombre} sí está disponible en este momento. 🍣${desc}`
    }
    return `Por ahora ${nombre} no está disponible. Puedo sugerirte otra opción del menú si quieres.`
  }

  // Menciona el producto pero no deja clara la intención
  if (norm.includes(nombreNorm.split(' ')[0] || '')) {
    return `${nombre} ${
      disponible ? 'está disponible' : 'no está disponible por ahora'
    }${precio ? ` y su precio es ${precio}` : ''}.${desc}`
  }

  return null
}

function construirRespuestaMenu(textoUsuario: string, productos: any[]): string | null {
  if (!productos || productos.length === 0) return null

  const norm = normalizar(textoUsuario)

  const hablaDeMenu =
    norm.includes('menu') ||
    norm.includes('carta') ||
    norm.includes('sushi') ||
    norm.includes('roll') ||
    norm.includes('rolls')

  // 1) Preguntas generales de menú: siempre devolvemos la lista
  if (hablaDeMenu && !norm.includes('30 piezas') && !norm.includes('50 piezas')) {
    return armarListaMenu(productos)
  }

  // 2) Preguntas por producto específico
  for (const p of productos) {
    const respProd = respuestaSobreProducto(norm, p)
    if (respProd) return respProd
  }

  // 3) Si igual menciona menú, al menos devolvemos la carta
  if (hablaDeMenu) {
    return armarListaMenu(productos)
  }

  return null
}

// --------- Respuestas de FAQ ---------

function construirRespuestaFAQ(textoUsuario: string, faqs: any[]): string | null {
  if (!faqs || faqs.length === 0) return null

  const norm = normalizar(textoUsuario)
  const tokens = norm.split(' ').filter(Boolean)

  let mejor: any | null = null
  let mejorScore = -1

  for (const f of faqs) {
    const textoFaq =
      (f.pregunta || '') + ' ' + (f.categoria ? f.categoria : '')
    const faqNorm = normalizar(textoFaq)
    const faqTokens = faqNorm.split(' ').filter(Boolean)

    let score = 0
    for (const t of tokens) {
      if (t.length <= 2) continue
      if (faqTokens.includes(t)) score += 2
      else if (faqTokens.some((ft: string) => ft.startsWith(t) || t.startsWith(ft))) {
        score += 1
      }
    }

    if (score > mejorScore) {
      mejorScore = score
      mejor = f
    }
  }

  if (mejor && mejorScore > 0) return mejor.respuesta
  return faqs[0].respuesta // fallback
}

// --------- Handler principal ---------

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const canal = body.canal as string
    const alias = body.alias as string
    const texto = body.texto as string

    if (!canal || !alias || !texto) {
      return NextResponse.json(
        { error: 'Faltan campos: canal, alias o texto' },
        { status: 400 }
      )
    }

    // 1) Cliente
    const { data: clienteExistente } = await supabase
      .from('clientes')
      .select('*')
      .eq('alias_red_social', alias)
      .eq('canal_principal', canal)
      .maybeSingle()

    let clienteId: string

    if (clienteExistente) {
      clienteId = clienteExistente.id
    } else {
      const { data: nuevoCliente, error: nuevoClienteError } = await supabase
        .from('clientes')
        .insert({
          alias_red_social: alias,
          nombre_mostrado: alias,
          canal_principal: canal,
        })
        .select()
        .maybeSingle()

      if (nuevoClienteError || !nuevoCliente) {
        console.error(nuevoClienteError)
        return NextResponse.json(
          { error: 'Error al crear cliente' },
          { status: 500 }
        )
      }

      clienteId = nuevoCliente.id
    }

    // 2) Conversación abierta
    const { data: convExistente, error: convError } = await supabase
      .from('conversaciones')
      .select('*')
      .eq('cliente_id', clienteId)
      .eq('canal', canal)
      .eq('estado', 'abierta')
      .order('creado_en', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (convError) {
      console.error(convError)
      return NextResponse.json(
        { error: 'Error al consultar conversación' },
        { status: 500 }
      )
    }

    let conversacionId: string

    if (convExistente) {
      conversacionId = convExistente.id
    } else {
      const { data: nuevaConv, error: nuevaConvError } = await supabase
        .from('conversaciones')
        .insert({
          cliente_id: clienteId,
          canal,
          estado: 'abierta',
          asunto: 'Conversación automática',
          ultimo_mensaje_en: new Date().toISOString(),
        })
        .select()
        .maybeSingle()

      if (nuevaConvError || !nuevaConv) {
        console.error(nuevaConvError)
        return NextResponse.json(
          { error: 'Error al crear conversación' },
          { status: 500 }
        )
      }

      conversacionId = nuevaConv.id
    }

    const ahora = new Date().toISOString()

    // 3) Guardar mensaje entrante
    const { error: msgError } = await supabase.from('mensajes').insert({
      conversacion_id: conversacionId,
      direccion: 'entrante',
      tipo_remitente: 'cliente',
      contenido: texto,
      creado_en: ahora,
    })

    if (msgError) {
      console.error(msgError)
      return NextResponse.json(
        { error: 'Error al guardar mensaje' },
        { status: 500 }
      )
    }

    await supabase
      .from('conversaciones')
      .update({ ultimo_mensaje_en: ahora })
      .eq('id', conversacionId)

    // 4) Cargar productos + FAQs
    const [{ data: productos }, { data: faqs }] = await Promise.all([
      supabase.from('productos').select('id,nombre,descripcion,precio,disponible'),
      supabase.from('faqs').select('*').eq('activo', true),
    ])

    // 5) Construir respuesta
    let respuestaBot: string | null = null

    if (productos && productos.length > 0) {
      respuestaBot = construirRespuestaMenu(texto, productos)
    }

    if (!respuestaBot && faqs && faqs.length > 0) {
      respuestaBot = construirRespuestaFAQ(texto, faqs)
    }

    if (!respuestaBot) {
      respuestaBot =
        'Gracias por tu mensaje 🧡. Puedo ayudarte con horarios, menú, precios y disponibilidad de productos. Intenta preguntarme, por ejemplo: "¿Qué hay en el menú hoy?" o "¿Cuánto vale el Sushi 30 piezas?".'
    }

    // 6) Guardar respuesta del bot
    const { error: botError } = await supabase.from('mensajes').insert({
      conversacion_id: conversacionId,
      direccion: 'saliente',
      tipo_remitente: 'bot',
      contenido: respuestaBot,
      creado_en: new Date().toISOString(),
    })

    if (botError) {
      console.error(botError)
      return NextResponse.json(
        { error: 'Error al guardar respuesta del bot' },
        { status: 500 }
      )
    }

    await supabase
      .from('conversaciones')
      .update({ ultimo_mensaje_en: new Date().toISOString() })
      .eq('id', conversacionId)

    return NextResponse.json({
      ok: true,
      respuestaBot,
    })
  } catch (e) {
    console.error(e)
    return NextResponse.json(
      { error: 'Error inesperado en el servidor' },
      { status: 500 }
    )
  }
}
