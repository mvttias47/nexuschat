'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabaseClient'
import Link from 'next/link'

type Faq = {
  id: string
  pregunta: string
  respuesta: string
  categoria: string | null
  activo: boolean
}

type Plantilla = {
  id: string
  titulo: string
  cuerpo: string
  categoria: string | null
  activo: boolean
}

type Tab = 'faq' | 'plantillas'

export default function ChatbotPage() {
  const [tab, setTab] = useState<Tab>('faq')

  const [faqs, setFaqs] = useState<Faq[]>([])
  const [plantillas, setPlantillas] = useState<Plantilla[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Form FAQ
  const [faqEditId, setFaqEditId] = useState<string | null>(null)
  const [faqPregunta, setFaqPregunta] = useState('')
  const [faqRespuesta, setFaqRespuesta] = useState('')
  const [faqCategoria, setFaqCategoria] = useState('')
  const [faqActivo, setFaqActivo] = useState(true)

  // Form Plantilla
  const [plantillaEditId, setPlantillaEditId] = useState<string | null>(null)
  const [plantillaTitulo, setPlantillaTitulo] = useState('')
  const [plantillaCuerpo, setPlantillaCuerpo] = useState('')
  const [plantillaCategoria, setPlantillaCategoria] = useState('')
  const [plantillaActivo, setPlantillaActivo] = useState(true)

  const resetFaqForm = () => {
    setFaqEditId(null)
    setFaqPregunta('')
    setFaqRespuesta('')
    setFaqCategoria('')
    setFaqActivo(true)
  }

  const resetPlantillaForm = () => {
    setPlantillaEditId(null)
    setPlantillaTitulo('')
    setPlantillaCuerpo('')
    setPlantillaCategoria('')
    setPlantillaActivo(true)
  }

  const cargarTodo = async () => {
    setCargando(true)
    const [faqRes, plantRes] = await Promise.all([
      supabase.from('faqs').select('*').order('pregunta'),
      supabase.from('plantillas_mensaje').select('*').order('titulo'),
    ])

    if (faqRes.error || plantRes.error) {
      console.error(faqRes.error || plantRes.error)
      setError('Error al cargar datos del chatbot')
    } else {
      setFaqs(faqRes.data as Faq[])
      setPlantillas(plantRes.data as Plantilla[])
      setError(null)
    }
    setCargando(false)
  }

  useEffect(() => {
    cargarTodo()
  }, [])

  // Guardar FAQ
  const handleGuardarFaq = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!faqPregunta.trim() || !faqRespuesta.trim()) return

    const payload = {
      pregunta: faqPregunta.trim(),
      respuesta: faqRespuesta.trim(),
      categoria: faqCategoria.trim() || null,
      activo: faqActivo,
      actualizado_en: new Date().toISOString(),
    }

    if (faqEditId) {
      const { error } = await supabase
        .from('faqs')
        .update(payload)
        .eq('id', faqEditId)
      if (error) {
        console.error(error)
        setError('Error al actualizar la FAQ')
      } else {
        await cargarTodo()
        resetFaqForm()
      }
    } else {
      const { error } = await supabase.from('faqs').insert(payload)
      if (error) {
        console.error(error)
        setError('Error al crear la FAQ')
      } else {
        await cargarTodo()
        resetFaqForm()
      }
    }
  }

  const handleEditarFaq = (f: Faq) => {
    setFaqEditId(f.id)
    setFaqPregunta(f.pregunta)
    setFaqRespuesta(f.respuesta)
    setFaqCategoria(f.categoria || '')
    setFaqActivo(f.activo)
  }

  const toggleFaqActiva = async (f: Faq) => {
    const { error } = await supabase
      .from('faqs')
      .update({ activo: !f.activo, actualizado_en: new Date().toISOString() })
      .eq('id', f.id)
    if (error) {
      console.error(error)
      setError('Error al actualizar FAQ')
    } else {
      setFaqs((prev) =>
        prev.map((x) => (x.id === f.id ? { ...x, activo: !x.activo } : x))
      )
    }
  }

  const eliminarFaq = async (id: string) => {
    if (!confirm('¿Eliminar esta FAQ de la base de conocimiento?')) return
    const { error } = await supabase.from('faqs').delete().eq('id', id)
    if (error) {
      console.error(error)
      setError('Error al eliminar FAQ')
    } else {
      await cargarTodo()
    }
  }

  // Guardar plantilla
  const handleGuardarPlantilla = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!plantillaTitulo.trim() || !plantillaCuerpo.trim()) return

    const payload = {
      titulo: plantillaTitulo.trim(),
      cuerpo: plantillaCuerpo.trim(),
      categoria: plantillaCategoria.trim() || null,
      activo: plantillaActivo,
      actualizado_en: new Date().toISOString(),
    }

    if (plantillaEditId) {
      const { error } = await supabase
        .from('plantillas_mensaje')
        .update(payload)
        .eq('id', plantillaEditId)
      if (error) {
        console.error(error)
        setError('Error al actualizar la plantilla')
      } else {
        await cargarTodo()
        resetPlantillaForm()
      }
    } else {
      const { error } = await supabase
        .from('plantillas_mensaje')
        .insert(payload)
      if (error) {
        console.error(error)
        setError('Error al crear la plantilla')
      } else {
        await cargarTodo()
        resetPlantillaForm()
      }
    }
  }

  const handleEditarPlantilla = (p: Plantilla) => {
    setPlantillaEditId(p.id)
    setPlantillaTitulo(p.titulo)
    setPlantillaCuerpo(p.cuerpo)
    setPlantillaCategoria(p.categoria || '')
    setPlantillaActivo(p.activo)
  }

  const togglePlantillaActiva = async (p: Plantilla) => {
    const { error } = await supabase
      .from('plantillas_mensaje')
      .update({
        activo: !p.activo,
        actualizado_en: new Date().toISOString(),
      })
      .eq('id', p.id)
    if (error) {
      console.error(error)
      setError('Error al actualizar plantilla')
    } else {
      setPlantillas((prev) =>
        prev.map((x) => (x.id === p.id ? { ...x, activo: !x.activo } : x))
      )
    }
  }
  
  const eliminarPlantilla = async (id: string) => {
    if (!confirm('¿Eliminar esta plantilla?')) return
    const { error } = await supabase
      .from('plantillas_mensaje')
      .delete()
      .eq('id', id)
    if (error) {
      console.error(error)
      setError('Error al eliminar plantilla')
    } else {
      await cargarTodo()
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-slate-50 flex flex-col">
      {/* Top bar */}
      <header className="border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-sm px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-400 flex items-center justify-center text-slate-950 font-extrabold shadow-lg shadow-emerald-500/40">
            N
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight">
              NexusChat · Chatbot
            </h1>
            <p className="text-xs text-slate-400">
              Base de conocimiento y plantillas de respuesta
            </p>
          </div>
        </div>
        <nav className="flex items-center gap-3 text-xs">
          <Link
            href="/"
            className="px-3 py-1 rounded-full border border-slate-700 text-slate-200 hover:border-slate-400"
          >
            Conversaciones
          </Link>
          <Link
            href="/menu"
            className="px-3 py-1 rounded-full border border-slate-700 text-slate-200 hover:border-slate-400"
          >
            Menú
          </Link>
          <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-950 font-semibold">
            Chatbot
          </span>
        </nav>
      </header>

      <main className="flex-1 px-4 md:px-8 py-6 flex flex-col gap-4">
        {/* Tabs */}
        <div className="flex gap-2 border-b border-slate-800/80">
          <button
            onClick={() => setTab('faq')}
            className={`px-4 py-2 text-xs font-semibold border-b-2 transition-all ${
              tab === 'faq'
                ? 'border-emerald-400 text-emerald-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Base de conocimiento (FAQ)
          </button>
          <button
            onClick={() => setTab('plantillas')}
            className={`px-4 py-2 text-xs font-semibold border-b-2 transition-all ${
              tab === 'plantillas'
                ? 'border-emerald-400 text-emerald-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Plantillas de mensaje
          </button>
        </div>

        {cargando ? (
          <div className="flex-1 flex items-center justify-center text-xs text-slate-400">
            Cargando configuración del chatbot…
          </div>
        ) : (
          <div className="flex-1 flex flex-col md:flex-row gap-6">
            {/* Listas */}
            <section className="flex-1 bg-slate-950/40 border border-slate-800/80 rounded-2xl p-4 md:p-5 shadow-lg shadow-slate-950/40">
              {tab === 'faq' ? (
                <>
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h2 className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-400">
                        Preguntas frecuentes
                      </h2>
                      <p className="text-xs text-slate-500">
                        Definen lo que el chatbot responde automáticamente.
                      </p>
                    </div>
                    <span className="text-[11px] text-slate-500">
                      Total: {faqs.length}
                    </span>
                  </div>

                  {faqs.length === 0 ? (
                    <div className="h-40 flex items-center justify-center text-xs text-slate-500 text-center">
                      Aún no hay FAQs. Agrega algunas a la derecha para que el
                      chatbot pueda responder preguntas comunes.
                    </div>
                  ) : (
                    <div className="space-y-3 max-h-[70vh] overflow-y-auto pr-1">
                      {faqs.map((f) => (
                        <div
                          key={f.id}
                          className="rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-3 hover:border-emerald-500/60 transition-all"
                        >
                          <div className="flex justify-between items-start gap-2">
                            <div>
                              <p className="text-xs font-semibold text-emerald-300 mb-1">
                                {f.pregunta}
                              </p>
                              <p className="text-xs text-slate-200 mb-1">
                                {f.respuesta}
                              </p>
                              {f.categoria && (
                                <p className="text-[11px] text-slate-500">
                                  Categoría: {f.categoria}
                                </p>
                              )}
                            </div>
                            <div className="flex flex-col items-end gap-2 text-[11px]">
                              <button
                                onClick={() => toggleFaqActiva(f)}
                                className={`px-2 py-[3px] rounded-full border text-[10px] ${
                                  f.activo
                                    ? 'bg-emerald-900/60 text-emerald-300 border-emerald-500/60'
                                    : 'bg-slate-800 text-slate-400 border-slate-600'
                                }`}
                              >
                                {f.activo ? 'Activa' : 'Inactiva'}
                              </button>
                              <div className="flex gap-2">
                                <button
                                  onClick={() => handleEditarFaq(f)}
                                  className="px-2 py-[3px] rounded-md border border-slate-600 text-slate-200 hover:border-slate-300"
                                >
                                  Editar
                                </button>
                                <button
                                  onClick={() => eliminarFaq(f.id)}
                                  className="px-2 py-[3px] rounded-md border border-rose-700 text-rose-300 hover:bg-rose-900/60"
                                >
                                  Eliminar
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h2 className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-400">
                        Plantillas de mensaje
                      </h2>
                      <p className="text-xs text-slate-500">
                        Textos rápidos para autocompletar respuestas en el chat.
                      </p>
                    </div>
                    <span className="text-[11px] text-slate-500">
                      Total: {plantillas.length}
                    </span>
                  </div>

                  {plantillas.length === 0 ? (
                    <div className="h-40 flex items-center justify-center text-xs text-slate-500 text-center">
                      Aún no hay plantillas. Crea algunas a la derecha para que
                      el personal pueda responder más rápido.
                    </div>
                  ) : (
                    <div className="space-y-3 max-h-[70vh] overflow-y-auto pr-1">
                      {plantillas.map((p) => (
                        <div
                          key={p.id}
                          className="rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-3 hover:border-emerald-500/60 transition-all"
                        >
                          <div className="flex justify-between items-start gap-2">
                            <div>
                              <p className="text-xs font-semibold text-emerald-300 mb-1">
                                {p.titulo}
                              </p>
                              <p className="text-xs text-slate-200 mb-1">
                                {p.cuerpo}
                              </p>
                              {p.categoria && (
                                <p className="text-[11px] text-slate-500">
                                  Categoría: {p.categoria}
                                </p>
                              )}
                            </div>
                            <div className="flex flex-col items-end gap-2 text-[11px]">
                              <button
                                onClick={() => togglePlantillaActiva(p)}
                                className={`px-2 py-[3px] rounded-full border text-[10px] ${
                                  p.activo
                                    ? 'bg-emerald-900/60 text-emerald-300 border-emerald-500/60'
                                    : 'bg-slate-800 text-slate-400 border-slate-600'
                                }`}
                              >
                                {p.activo ? 'Activa' : 'Inactiva'}
                              </button>
                              <div className="flex gap-2">
                                <button
                                  onClick={() => handleEditarPlantilla(p)}
                                  className="px-2 py-[3px] rounded-md border border-slate-600 text-slate-200 hover:border-slate-300"
                                >
                                  Editar
                                </button>
                                <button
                                  onClick={() => eliminarPlantilla(p.id)}
                                  className="px-2 py-[3px] rounded-md border border-rose-700 text-rose-300 hover:bg-rose-900/60"
                                >
                                  Eliminar
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}

              {error && (
                <p className="mt-3 text-[11px] text-rose-400 bg-rose-900/40 border border-rose-700/60 rounded-lg px-3 py-2">
                  {error}
                </p>
              )}
            </section>

            {/* Formularios */}
            <aside className="md:w-80 bg-slate-950/40 border border-slate-800/80 rounded-2xl p-4 md:p-5 shadow-lg shadow-slate-950/40 text-xs">
              {tab === 'faq' ? (
                <>
                  <h2 className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-400 mb-3">
                    {faqEditId ? 'Editar FAQ' : 'Nueva FAQ'}
                  </h2>
                  <form className="space-y-3" onSubmit={handleGuardarFaq}>
                    <div>
                      <label className="block mb-1 text-slate-300">
                        Pregunta
                      </label>
                      <input
                        className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/70"
                        value={faqPregunta}
                        onChange={(e) => setFaqPregunta(e.target.value)}
                        placeholder="Ej: ¿Cuál es el horario de atención?"
                      />
                    </div>
                    <div>
                      <label className="block mb-1 text-slate-300">
                        Respuesta
                      </label>
                      <textarea
                        className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/70"
                        rows={3}
                        value={faqRespuesta}
                        onChange={(e) => setFaqRespuesta(e.target.value)}
                        placeholder="Ej: Atendemos de martes a domingo de 12:00 a 22:00 hrs."
                      />
                    </div>
                    <div>
                      <label className="block mb-1 text-slate-300">
                        Categoría (opcional)
                      </label>
                      <input
                        className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/70"
                        value={faqCategoria}
                        onChange={(e) => setFaqCategoria(e.target.value)}
                        placeholder="Ej: horarios, delivery, precios…"
                      />
                    </div>
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-slate-300">Activa</span>
                      <button
                        type="button"
                        onClick={() => setFaqActivo((v) => !v)}
                        className={`w-14 h-7 rounded-full flex items-center px-1 border text-[10px] transition-all ${
                          faqActivo
                            ? 'bg-emerald-500/90 border-emerald-400 justify-end text-slate-950'
                            : 'bg-slate-800 border-slate-600 justify-start text-slate-300'
                        }`}
                      >
                        <span className="h-5 w-5 rounded-full bg-slate-950 shadow" />
                      </button>
                    </div>

                    <div className="flex gap-2 pt-3">
                      <button
                        type="submit"
                        className="flex-1 px-3 py-2 rounded-lg bg-gradient-to-br from-emerald-500 to-cyan-500 text-slate-950 font-semibold shadow-lg shadow-emerald-500/40"
                      >
                        {faqEditId ? 'Actualizar' : 'Guardar FAQ'}
                      </button>
                      {faqEditId && (
                        <button
                          type="button"
                          onClick={resetFaqForm}
                          className="px-3 py-2 rounded-lg border border-slate-700 text-slate-200 hover:border-slate-400"
                        >
                          Cancelar
                        </button>
                      )}
                    </div>
                  </form>
                </>
              ) : (
                <>
                  <h2 className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-400 mb-3">
                    {plantillaEditId
                      ? 'Editar plantilla'
                      : 'Nueva plantilla de mensaje'}
                  </h2>
                  <form
                    className="space-y-3"
                    onSubmit={handleGuardarPlantilla}
                  >
                    <div>
                      <label className="block mb-1 text-slate-300">
                        Título
                      </label>
                      <input
                        className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/70"
                        value={plantillaTitulo}
                        onChange={(e) => setPlantillaTitulo(e.target.value)}
                        placeholder="Ej: Saludo inicial"
                      />
                    </div>
                    <div>
                      <label className="block mb-1 text-slate-300">
                        Cuerpo del mensaje
                      </label>
                      <textarea
                        className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/70"
                        rows={3}
                        value={plantillaCuerpo}
                        onChange={(e) => setPlantillaCuerpo(e.target.value)}
                        placeholder="Ej: Hola, gracias por escribir a Sushi X..."
                      />
                    </div>
                    <div>
                      <label className="block mb-1 text-slate-300">
                        Categoría (opcional)
                      </label>
                      <input
                        className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/70"
                        value={plantillaCategoria}
                        onChange={(e) => setPlantillaCategoria(e.target.value)}
                        placeholder="Ej: saludo, cierre, confirmación…"
                      />
                    </div>
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-slate-300">Activa</span>
                      <button
                        type="button"
                        onClick={() => setPlantillaActivo((v) => !v)}
                        className={`w-14 h-7 rounded-full flex items-center px-1 border text-[10px] transition-all ${
                          plantillaActivo
                            ? 'bg-emerald-500/90 border-emerald-400 justify-end text-slate-950'
                            : 'bg-slate-800 border-slate-600 justify-start text-slate-300'
                        }`}
                      >
                        <span className="h-5 w-5 rounded-full bg-slate-950 shadow" />
                      </button>
                    </div>

                    <div className="flex gap-2 pt-3">
                      <button
                        type="submit"
                        className="flex-1 px-3 py-2 rounded-lg bg-gradient-to-br from-emerald-500 to-cyan-500 text-slate-950 font-semibold shadow-lg shadow-emerald-500/40"
                      >
                        {plantillaEditId
                          ? 'Actualizar'
                          : 'Guardar plantilla'}
                      </button>
                      {plantillaEditId && (
                        <button
                          type="button"
                          onClick={resetPlantillaForm}
                          className="px-3 py-2 rounded-lg border border-slate-700 text-slate-200 hover:border-slate-400"
                        >
                          Cancelar
                        </button>
                      )}
                    </div>
                  </form>
                </>
              )}
            </aside>
          </div>
        )}

        {error && (
          <p className="text-[11px] text-rose-400 bg-rose-900/40 border border-rose-700/60 rounded-lg px-3 py-2 mt-2">
            {error}
          </p>
        )}
      </main>
    </div>
  )
}
