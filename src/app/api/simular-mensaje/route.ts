import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabaseClient'

// Tipos básicos
type Canal = 'whatsapp' | 'instagram' | 'messenger'

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const canal: Canal = body.canal
    const alias: string = body.alias
    const texto: string = body.texto

    if (!canal || !alias || !texto) {
      return NextResponse.json(
        { error: 'Faltan campos: canal, alias o texto' },
        { status: 400 }
      )
    }

    // 1) Buscar o crear cliente
    const { data: clienteExistente, error: clienteError } = await supabase
      .from('clientes')
      .select('*')
      .eq('alias_red_social', alias)
      .eq('canal_principal', canal)
      .maybeSingle()

    if (clienteError) {
      console.error(clienteError)
      return NextResponse.json(
        { error: 'Error al consultar cliente' },
        { status: 500 }
      )
    }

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

    // 2) Buscar o crear conversación abierta para ese cliente + canal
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

    // 3) Insertar mensaje entrante del cliente
    const now = new Date().toISOString()

    const { error: msgError } = await supabase.from('mensajes').insert({
      conversacion_id: conversacionId,
      direccion: 'entrante',
      tipo_remitente: 'cliente',
      contenido: texto,
      creado_en: now,
    })

    if (msgError) {
      console.error(msgError)
      return NextResponse.json(
        { error: 'Error al guardar mensaje' },
        { status: 500 }
      )
    }

    // Actualizar timestamp de último mensaje
    await supabase
      .from('conversaciones')
      .update({ ultimo_mensaje_en: now })
      .eq('id', conversacionId)

    // 4) Buscar FAQ para auto-responder (simple, pero suficiente para demo)
    // Estrategia: usar categoria como "trigger" y buscar si el texto contiene esa palabra.
    const { data: faqsActivas, error: faqError } = await supabase
      .from('faqs')
      .select('*')
      .eq('activo', true)

    if (faqError) {
      console.error(faqError)
      return NextResponse.json(
        { error: 'Error al consultar FAQs' },
        { status: 500 }
      )
    }

    const lower = texto.toLowerCase()

    // Buscamos la primera FAQ cuya categoría esté incluida en el texto.
    // Ej: categoria = "horarios" → mensaje contiene "horario".
    const match = (faqsActivas || []).find((f: any) => {
      if (!f.categoria) return false
      const cat = (f.categoria as string).toLowerCase()
      return lower.includes(cat.replace(/s$/, '')) // "horarios" ≈ "horario"
    })

    let respuestaBot: string | null = null

    if (match) {
      respuestaBot = match.respuesta as string

      const { error: botError } = await supabase.from('mensajes').insert({
        conversacion_id: conversacionId,
        direccion: 'saliente',
        tipo_remitente: 'bot',
        contenido: respuestaBot,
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
    }

    return NextResponse.json({
      ok: true,
      clienteId,
      conversacionId,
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
