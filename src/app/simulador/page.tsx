'use client'

import { useState } from 'react'

type Canal = 'whatsapp' | 'instagram' | 'messenger'

export default function SimuladorPage() {
  const [canal, setCanal] = useState<Canal>('whatsapp')
  const [alias, setAlias] = useState('56912345678')
  const [texto, setTexto] = useState('¿Cuál es el horario de atención?')
  const [resultado, setResultado] = useState<string | null>(null)
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault()
    setCargando(true)
    setError(null)
    setResultado(null)

    try {
      const res = await fetch('/api/simular-mensaje', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ canal, alias, texto }),
      })

      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Error al enviar mensaje')
      } else {
        setResultado(
          data.respuestaBot
            ? `Mensaje enviado. El bot respondió: "${data.respuestaBot}"`
            : 'Mensaje enviado. No había FAQ asociada, no se respondió automáticamente.'
        )
      }
    } catch (err) {
      console.error(err)
      setError('Error de red')
    } finally {
      setCargando(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-slate-50 flex items-center justify-center px-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-800/80 bg-slate-950/80 p-6 shadow-xl shadow-slate-950/60">
        <h1 className="text-xl font-semibold mb-1">Simulador de canal</h1>
        <p className="text-xs text-slate-400 mb-4">
          Envía un mensaje como si fuera desde WhatsApp / Instagram. El mensaje
          se guardará en la BD y se verá en el panel de conversaciones. Si
          coincide con una FAQ activa, el chatbot responderá automáticamente.
        </p>

        <form onSubmit={enviar} className="space-y-3 text-xs">
          <div>
            <label className="block mb-1 text-slate-300">Canal</label>
            <select
              value={canal}
              onChange={(e) => setCanal(e.target.value as Canal)}
              className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-xs text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/70"
            >
              <option value="whatsapp">WhatsApp</option>
              <option value="instagram">Instagram</option>
              <option value="messenger">Llamadas</option>
            </select>
          </div>

          <div>
            <label className="block mb-1 text-slate-300">
              Alias / número / @usuario
            </label>
            <input
              className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/70"
              value={alias}
              onChange={(e) => setAlias(e.target.value)}
              placeholder="Ej: 56912345678 o @cliente"
            />
          </div>

          <div>
            <label className="block mb-1 text-slate-300">Mensaje</label>
            <textarea
              className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/70"
              rows={3}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="Ej: ¿Cuál es el horario de atención?"
            />
          </div>

          <button
            type="submit"
            disabled={cargando}
            className="w-full mt-2 px-3 py-2 rounded-lg bg-gradient-to-br from-emerald-500 to-cyan-500 text-slate-950 font-semibold shadow-lg shadow-emerald-500/40 disabled:opacity-40"
          >
            {cargando ? 'Enviando…' : 'Enviar mensaje simulado'}
          </button>
        </form>

        {resultado && (
          <p className="mt-3 text-[11px] text-emerald-300 bg-emerald-900/30 border border-emerald-600/60 rounded-lg px-3 py-2">
            {resultado}
          </p>
        )}
        {error && (
          <p className="mt-3 text-[11px] text-rose-400 bg-rose-900/40 border border-rose-700/60 rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        <p className="mt-4 text-[11px] text-slate-500">
          Tip: luego de enviar, abre{' '}
          <span className="font-semibold">/</span> (página de conversaciones) y
          selecciona la conversación del alias que usaste para ver el flujo
          completo.
        </p>
      </div>
    </div>
  )
}
