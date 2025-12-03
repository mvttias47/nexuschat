'use client'

import { useEffect, useRef, useState } from 'react'

type Mensaje = {
  id: string
  texto: string
  from: 'user' | 'bot'
  creadoEn: string
}

const STORAGE_KEY = 'nexuschat_cliente_demo_historial_v1'

// alias/canal que ya usas en el simulador para que aparezca en el panel
const DEMO_ALIAS = 'cliente_demo_wsp'
const DEMO_CANAL = 'WhatsApp'

export default function ClienteDemoPage() {
  const [mensajes, setMensajes] = useState<Mensaje[]>([])
  const [input, setInput] = useState('')
  const [enviando, setEnviando] = useState(false)
  const chatRef = useRef<HTMLDivElement | null>(null)

  // cargar historial local
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const data: Mensaje[] = JSON.parse(raw)
        setMensajes(data)
      } else {
        // primer mensaje del bot
        const bienvenida: Mensaje = {
          id: 'bot-inicial',
          from: 'bot',
          texto:
            '¡Hola! Soy el asistente de SushiPops 🍣. Pregúntame por el horario, el menú de hoy o el precio de un producto.',
          creadoEn: new Date().toISOString(),
        }
        setMensajes([bienvenida])
      }
    } catch {}
  }, [])

  // guardar historial local
  useEffect(() => {
    if (typeof window === 'undefined') return
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(mensajes))
  }, [mensajes])

  // scroll abajo
  useEffect(() => {
    if (chatRef.current) {
      chatRef.current.scrollTop = chatRef.current.scrollHeight
    }
  }, [mensajes])

  const enviarMensaje = async () => {
    const texto = input.trim()
    if (!texto || enviando) return

    const msgUser: Mensaje = {
      id: `user-${Date.now()}`,
      from: 'user',
      texto,
      creadoEn: new Date().toISOString(),
    }

    setMensajes((prev) => [...prev, msgUser])
    setInput('')
    setEnviando(true)

    try {
      // 1) Llamada al bot (MISMA LÓGICA QUE YA TENÍAS)
      const res = await fetch('/api/bot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mensaje: texto }),
      })

      const data = await res.json()
      const respuestaTexto =
        data?.respuesta ?? 'No pude generar una respuesta.'

      // 2) REGISTRO EN EL CENTRALIZADOR (NUEVO, NO AFECTA LA RESPUESTA)
      //    Usa el mismo endpoint que el simulador para escribir en Supabase
      try {
        await fetch('/api/simular-mensaje', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            canal: DEMO_CANAL,
            alias: DEMO_ALIAS,
            texto, // mensaje del cliente
          }),
        })
      } catch (e) {
        // si falla esto, SOLO se deja de registrar en el panel,
        // pero el bot sigue respondiendo normal
        console.error('Error registrando en centralizador:', e)
      }

      // 3) PINTAR RESPUESTA DEL BOT EN EL CHAT (IGUAL QUE ANTES)
      const msgBot: Mensaje = {
        id: `bot-${Date.now()}`,
        from: 'bot',
        texto: respuestaTexto,
        creadoEn: new Date().toISOString(),
      }

      setMensajes((prev) => [...prev, msgBot])
    } catch {
      const msgError: Mensaje = {
        id: `bot-error-${Date.now()}`,
        from: 'bot',
        texto: 'Hubo un problema al responder. Intenta nuevamente.',
        creadoEn: new Date().toISOString(),
      }
      setMensajes((prev) => [...prev, msgError])
    } finally {
      setEnviando(false)
    }
  }

  const manejarSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    enviarMensaje()
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-slate-50 flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-3xl rounded-3xl bg-slate-950/70 border border-slate-800/80 shadow-[0_0_60px_rgba(16,185,129,0.15)] overflow-hidden flex flex-col">

        {/* Header */}
        <header className="px-6 py-4 bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-slate-950/10 flex items-center justify-center font-extrabold">
              S
            </div>
            <div>
              <h1 className="text-lg font-semibold leading-tight">
                SushiPops · Chatbot
              </h1>
              <p className="text-xs">Atención automática en tiempo real</p>
            </div>
          </div>

          <div className="text-right text-xs">
            <p className="font-semibold">Demo cliente</p>
            <p className="text-slate-900/80">Online · responde &lt;2s</p>
          </div>
        </header>

        {/* Chat */}
        <div
          ref={chatRef}
          className="flex-1 px-4 md:px-6 py-4 bg-gradient-to-b from-slate-950/60 to-slate-950 overflow-y-auto space-y-3"
        >
          {mensajes.map((m) => (
            <div
              key={m.id}
              className={`flex ${
                m.from === 'user' ? 'justify-end' : 'justify-start'
              }`}
            >
              <div
                className={`max-w-[80%] rounded-2xl px-4 py-2 text-sm shadow-md ${
                  m.from === 'user'
                    ? 'bg-emerald-500 text-slate-950 rounded-br-sm'
                    : 'bg-slate-800 text-slate-50 rounded-bl-sm'
                }`}
              >
                {m.texto}
              </div>
            </div>
          ))}
        </div>

        {/* Input */}
        <form
          onSubmit={manejarSubmit}
          className="px-4 md:px-6 py-3 border-t border-slate-800/80 bg-slate-950/90 flex items-center gap-3"
        >
          <input
            className="flex-1 rounded-full bg-slate-900 border border-slate-700 px-4 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/70"
            placeholder='Ej: "¿Qué hay en el menú hoy?" o "¿Cuánto vale el Sushi 30 piezas?"'
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
          <button
            type="submit"
            disabled={enviando || !input.trim()}
            className="px-5 py-2 rounded-full bg-gradient-to-br from-emerald-500 to-cyan-500 text-slate-950 text-sm font-semibold shadow-lg shadow-emerald-500/40 disabled:opacity-40"
          >
            {enviando ? 'Enviando…' : 'Enviar'}
          </button>
        </form>
      </div>
    </div>
  )
}
