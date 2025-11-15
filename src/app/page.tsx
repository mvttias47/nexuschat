'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabaseClient'

type Cliente = {
  id: string
  alias_red_social: string
  nombre_mostrado: string | null
  canal_principal: 'whatsapp' | 'instagram' | 'messenger'
}

type Conversacion = {
  id: string
  cliente_id: string
  canal: 'whatsapp' | 'instagram' | 'messenger'
  estado: 'abierta' | 'cerrada'
  asunto: string | null
  ultimo_mensaje_en: string | null
  creado_en: string
}

type Mensaje = {
  id: string
  conversacion_id: string
  direccion: 'entrante' | 'saliente'
  tipo_remitente: 'cliente' | 'trabajador' | 'bot'
  contenido: string
  creado_en: string
}

type CanalFiltro = 'todos' | 'whatsapp' | 'instagram' | 'messenger'
type EstadoFiltro = 'todas' | 'abierta' | 'cerrada'

export default function NexusChat() {
  const [clientesMap, setClientesMap] = useState<Record<string, Cliente>>({})
  const [conversaciones, setConversaciones] = useState<Conversacion[]>([])
  const [conversacionSeleccionada, setConversacionSeleccionada] =
    useState<Conversacion | null>(null)
  const [mensajes, setMensajes] = useState<Mensaje[]>([])
  const [mensajeNuevo, setMensajeNuevo] = useState('')
  const [cargandoMensajes, setCargandoMensajes] = useState(false)
  const [cargandoInbox, setCargandoInbox] = useState(true)

  const [filtroCanal, setFiltroCanal] = useState<CanalFiltro>('todos')
  const [filtroEstado, setFiltroEstado] = useState<EstadoFiltro>('todas')

  // 1) Cargar clientes y conversaciones al iniciar
  useEffect(() => {
    const cargarInbox = async () => {
      setCargandoInbox(true)

      const [{ data: clientesData }, { data: convData }] = await Promise.all([
        supabase.from('clientes').select('*'),
        supabase
          .from('conversaciones')
          .select('*')
          .order('ultimo_mensaje_en', { ascending: false })
          .order('creado_en', { ascending: false }),
      ])

      const map: Record<string, Cliente> = {}
      ;(clientesData || []).forEach((c: any) => {
        map[c.id] = c as Cliente
      })

      setClientesMap(map)
      setConversaciones((convData || []) as Conversacion[])

      setCargandoInbox(false)
    }

    cargarInbox()
  }, [])

  // 2) Cuando se selecciona una conversación, cargar sus mensajes
  useEffect(() => {
    if (!conversacionSeleccionada) {
      setMensajes([])
      return
    }

    const cargarMensajes = async () => {
      setCargandoMensajes(true)
      const { data, error } = await supabase
        .from('mensajes')
        .select('*')
        .eq('conversacion_id', conversacionSeleccionada.id)
        .order('creado_en', { ascending: true })

      if (!error && data) {
        setMensajes(data as Mensaje[])
      } else {
        console.error(error)
      }
      setCargandoMensajes(false)
    }

    cargarMensajes()

    // Suscripción en tiempo real SOLO a los mensajes de esta conversación
    const canal = supabase
      .channel(`mensajes-${conversacionSeleccionada.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'mensajes',
          filter: `conversacion_id=eq.${conversacionSeleccionada.id}`,
        },
        (payload) => {
          const nuevo = payload.new as Mensaje
          setMensajes((prev) => [...prev, nuevo])
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(canal)
    }
  }, [conversacionSeleccionada])

  // 3) Enviar mensaje como trabajador
  const handleEnviar = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!conversacionSeleccionada || !mensajeNuevo.trim()) return

    const { error } = await supabase.from('mensajes').insert({
      conversacion_id: conversacionSeleccionada.id,
      direccion: 'saliente',
      tipo_remitente: 'trabajador',
      contenido: mensajeNuevo.trim(),
    })

    if (error) {
      console.error(error)
      return
    }

    setMensajeNuevo('')
  }

  // 4) Utilidades de UI

  const conversacionesFiltradas = conversaciones.filter((c) => {
    if (filtroCanal !== 'todos' && c.canal !== filtroCanal) return false
    if (filtroEstado !== 'todas' && c.estado !== filtroEstado) return false
    return true
  })

  const getNombreCliente = (conv: Conversacion) => {
    const cliente = clientesMap[conv.cliente_id]
    if (!cliente) return 'Cliente desconocido'
    return cliente.nombre_mostrado || cliente.alias_red_social
  }

  const getEtiquetaCanal = (canal: Conversacion['canal']) => {
    if (canal === 'whatsapp') return 'WhatsApp'
    if (canal === 'instagram') return 'Instagram'
    return 'Llamadas'
  }

  const getChipCanalClase = (canal: Conversacion['canal']) => {
    if (canal === 'whatsapp')
      return 'bg-emerald-900/60 text-emerald-300 border-emerald-500/40'
    if (canal === 'instagram')
      return 'bg-pink-900/60 text-pink-300 border-pink-500/40'
    return 'bg-sky-900/60 text-sky-300 border-sky-500/40'
  }

  const formatHora = (fechaStr: string | null) => {
    if (!fechaStr) return ''
    const d = new Date(fechaStr)
    return d.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })
  }

  const clienteActual =
    conversacionSeleccionada && clientesMap[conversacionSeleccionada.cliente_id]

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-slate-50 flex flex-col">
      {/* Barra superior */}
      <header className="border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-sm px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-400 flex items-center justify-center text-slate-950 font-extrabold shadow-lg shadow-emerald-500/40">
            N
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight">
              NexusChat
            </h1>
            <p className="text-xs text-slate-400">
              Centralizador de mensajes · Sushi
            </p>
          </div>
        </div>
        <div className="hidden md:flex items-center gap-3 text-xs">
          <span className="px-2 py-1 rounded-full bg-emerald-900/40 text-emerald-300 border border-emerald-500/40">
            Online · Tiempo real &lt; 2s
          </span>
        </div>
      </header>

      {/* Layout principal */}
      <main className="flex flex-1 overflow-hidden">
        {/* Sidebar izquierda: filtros */}
        <aside className="hidden md:flex w-64 flex-col border-r border-slate-800/70 bg-slate-950/60 backdrop-blur-sm">
          <div className="p-4 border-b border-slate-800/80">
            <h2 className="text-xs font-semibold uppercase tracking-[0.15em] text-slate-400 mb-3">
              Canales
            </h2>
            <div className="flex flex-col gap-2">
              {[
                { id: 'todos', label: 'Todos' },
                { id: 'whatsapp', label: 'WhatsApp' },
                { id: 'instagram', label: 'Instagram' },
                { id: 'messenger', label: 'Llamadas' },
              ].map((c) => (
                <button
                  key={c.id}
                  onClick={() => setFiltroCanal(c.id as CanalFiltro)}
                  className={`flex items-center justify-between px-3 py-2 rounded-md text-xs border transition-all ${
                    filtroCanal === c.id
                      ? 'bg-slate-100 text-slate-950 border-slate-100'
                      : 'bg-slate-900/60 text-slate-200 border-slate-700 hover:border-slate-500'
                  }`}
                >
                  <span>{c.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="p-4">
            <h2 className="text-xs font-semibold uppercase tracking-[0.15em] text-slate-400 mb-3">
              Estado
            </h2>
            <div className="flex flex-col gap-2 text-xs">
              <button
                onClick={() => setFiltroEstado('todas')}
                className={`px-3 py-2 rounded-md border ${
                  filtroEstado === 'todas'
                    ? 'bg-slate-100 text-slate-950 border-slate-100'
                    : 'bg-slate-900/60 text-slate-200 border-slate-700 hover:border-slate-500'
                }`}
              >
                Todas
              </button>
              <button
                onClick={() => setFiltroEstado('abierta')}
                className={`px-3 py-2 rounded-md border flex justify-between items-center ${
                  filtroEstado === 'abierta'
                    ? 'bg-emerald-900/50 text-emerald-100 border-emerald-500/60'
                    : 'bg-slate-900/60 text-slate-200 border-slate-700 hover:border-slate-500'
                }`}
              >
                <span>Abiertas</span>
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
              </button>
              <button
                onClick={() => setFiltroEstado('cerrada')}
                className={`px-3 py-2 rounded-md border ${
                  filtroEstado === 'cerrada'
                    ? 'bg-slate-800 text-slate-100 border-slate-500'
                    : 'bg-slate-900/60 text-slate-200 border-slate-700 hover:border-slate-500'
                }`}
              >
                Cerradas
              </button>
            </div>
          </div>
        </aside>

        {/* Columna central: lista de conversaciones */}
        <section className="w-full md:w-80 border-r border-slate-800/70 bg-slate-950/40 backdrop-blur-sm flex flex-col">
          <div className="px-4 py-3 border-b border-slate-800/80 flex items-center justify-between">
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-[0.15em] text-slate-400">
                Conversaciones
              </h2>
              <p className="text-[11px] text-slate-500">
                Selecciona un chat para responder
              </p>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto">
            {cargandoInbox ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                Cargando conversaciones…
              </div>
            ) : conversacionesFiltradas.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500 px-4 text-center">
                No hay conversaciones con los filtros actuales.
              </div>
            ) : (
              <ul className="divide-y divide-slate-800/80">
                {conversacionesFiltradas.map((conv) => {
                  const seleccionada =
                    conversacionSeleccionada &&
                    conversacionSeleccionada.id === conv.id
                  const cliente = clientesMap[conv.cliente_id]
                  return (
                    <li
                      key={conv.id}
                      onClick={() => setConversacionSeleccionada(conv)}
                      className={`px-4 py-3 cursor-pointer transition-all ${
                        seleccionada
                          ? 'bg-slate-100 text-slate-900'
                          : 'hover:bg-slate-900/80'
                      }`}
                    >
                      <div className="flex justify-between items-start gap-2">
                        <div>
                          <p
                            className={`text-sm font-medium ${
                              seleccionada
                                ? 'text-slate-900'
                                : 'text-slate-100'
                            }`}
                          >
                            {cliente
                              ? cliente.nombre_mostrado ||
                                cliente.alias_red_social
                              : 'Cliente desconocido'}
                          </p>
                          <p
                            className={`text-[11px] mt-1 ${
                              seleccionada
                                ? 'text-slate-700'
                                : 'text-slate-400'
                            }`}
                          >
                            {conv.asunto || 'Sin asunto'}
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-1">
                          <span
                            className={`px-2 py-[2px] rounded-full text-[10px] border ${getChipCanalClase(
                              conv.canal
                            )}`}
                          >
                            {getEtiquetaCanal(conv.canal)}
                          </span>
                          <span className="text-[10px] text-slate-500">
                            {formatHora(conv.ultimo_mensaje_en || conv.creado_en)}
                          </span>
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </section>

        {/* Panel derecho: chat + info del cliente */}
        <section className="flex-1 flex flex-col bg-slate-950/30">
          {/* Cabecera del chat */}
          <div className="px-4 py-3 border-b border-slate-800/80 flex items-center justify-between bg-slate-950/60 backdrop-blur-sm">
            {conversacionSeleccionada && clienteActual ? (
              <>
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-full bg-gradient-to-br from-emerald-400 to-cyan-400 flex items-center justify-center text-slate-950 text-sm font-bold">
                    {(
                      (clienteActual.nombre_mostrado ||
                        clienteActual.alias_red_social)[0] || '?'
                    ).toUpperCase()}
                  </div>
                  <div>
                    <p className="text-sm font-semibold">
                      {clienteActual.nombre_mostrado ||
                        clienteActual.alias_red_social}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {getEtiquetaCanal(conversacionSeleccionada.canal)} ·{' '}
                      {conversacionSeleccionada.estado === 'abierta'
                        ? 'Conversación abierta'
                        : 'Conversación cerrada'}
                    </p>
                  </div>
                </div>
              </>
            ) : (
              <p className="text-xs text-slate-400">
                Selecciona una conversación para comenzar a chatear.
              </p>
            )}
          </div>

          {/* Área de mensajes */}
          <div className="flex-1 flex flex-col md:flex-row">
            {/* Chat principal */}
            <div className="flex-1 flex flex-col">
              <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
                {!conversacionSeleccionada ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-500 text-center">
                    Elige una conversación de la lista para ver los mensajes y
                    responder a tus clientes.
                  </div>
                ) : cargandoMensajes ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-400">
                    Cargando mensajes…
                  </div>
                ) : mensajes.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-xs text-slate-500 text-center">
                    Aún no hay mensajes en esta conversación.
                  </div>
                ) : (
                  mensajes.map((m) => {
                    const esSaliente = m.direccion === 'saliente'
                    const etiqueta =
                      m.tipo_remitente === 'cliente'
                        ? 'Cliente'
                        : m.tipo_remitente === 'trabajador'
                        ? 'Tú'
                        : 'Bot'
                    return (
                      <div
                        key={m.id}
                        className={`flex ${
                          esSaliente ? 'justify-end' : 'justify-start'
                        }`}
                      >
                        <div className="max-w-[70%]">
                          <div
                            className={`text-[11px] mb-1 ${
                              esSaliente
                                ? 'text-slate-400 text-right'
                                : 'text-slate-500'
                            }`}
                          >
                            {etiqueta} · {formatHora(m.creado_en)}
                          </div>
                          <div
                            className={`px-3 py-2 rounded-2xl text-sm shadow-sm ${
                              esSaliente
                                ? 'bg-gradient-to-br from-emerald-500 to-cyan-500 text-slate-950'
                                : 'bg-slate-800 text-slate-100'
                            }`}
                          >
                            {m.contenido}
                          </div>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>

              {/* Input de envío */}
              <form
                onSubmit={handleEnviar}
                className="border-t border-slate-800/80 px-4 py-3 bg-slate-950/70 backdrop-blur-sm flex gap-3"
              >
                <input
                  disabled={!conversacionSeleccionada}
                  className="flex-1 rounded-xl bg-slate-900 border border-slate-700 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/70 focus:border-emerald-500/60 disabled:opacity-40"
                  placeholder={
                    conversacionSeleccionada
                      ? 'Escribe una respuesta…'
                      : 'Selecciona una conversación para responder'
                  }
                  value={mensajeNuevo}
                  onChange={(e) => setMensajeNuevo(e.target.value)}
                />
                <button
                  type="submit"
                  disabled={!conversacionSeleccionada || !mensajeNuevo.trim()}
                  className="px-4 py-2 rounded-xl text-sm font-semibold bg-gradient-to-br from-emerald-500 to-cyan-500 text-slate-950 shadow-lg shadow-emerald-500/40 disabled:opacity-40 disabled:shadow-none"
                >
                  Enviar
                </button>
              </form>
            </div>

            {/* Panel lateral: resumen / futuro menú, FAQ, etc. */}
            <aside className="w-full md:w-80 border-t md:border-t-0 md:border-l border-slate-800/80 bg-slate-950/50 px-4 py-4 flex flex-col gap-4 text-xs">
              <div>
                <h3 className="uppercase tracking-[0.15em] text-[11px] text-slate-400 mb-2">
                  Resumen del cliente
                </h3>
                {clienteActual ? (
                  <div className="space-y-1 text-[11px]">
                    <p className="text-slate-200">
                      <span className="font-semibold">Nombre: </span>
                      {clienteActual.nombre_mostrado ||
                        clienteActual.alias_red_social}
                    </p>
                    <p className="text-slate-400">
                      <span className="font-semibold text-slate-300">
                        Alias/red:
                      </span>{' '}
                      {clienteActual.alias_red_social}
                    </p>
                    <p className="text-slate-400">
                      <span className="font-semibold text-slate-300">
                        Canal principal:
                      </span>{' '}
                      {getEtiquetaCanal(clienteActual.canal_principal)}
                    </p>
                  </div>
                ) : (
                  <p className="text-slate-500">
                    Selecciona una conversación para ver los detalles del
                    cliente.
                  </p>
                )}
              </div>

              <div>
                <h3 className="uppercase tracking-[0.15em] text-[11px] text-slate-400 mb-2">
                  Próximos pasos
                </h3>
                <ul className="space-y-1 text-[11px] text-slate-400 list-disc list-inside">
                  <li>
                    Integrar menú y disponibilidad usando la tabla{' '}
                    <code className="bg-slate-900 px-1 rounded">
                      productos
                    </code>
                    .
                  </li>
                  <li>
                    Conectar el chatbot a la tabla{' '}
                    <code className="bg-slate-900 px-1 rounded">faqs</code>.
                  </li>
                  <li>
                    Agregar plantillas de respuesta desde{' '}
                    <code className="bg-slate-900 px-1 rounded">
                      plantillas_mensaje
                    </code>
                    .
                  </li>
                </ul>
              </div>
            </aside>
          </div>
        </section>
      </main>
    </div>
  )
}
