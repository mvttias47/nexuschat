'use client'

import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabaseClient'
import Link from 'next/link'

type Producto = {
  id: string
  nombre: string
  descripcion: string | null
  precio: number
  disponible: boolean
  creado_en: string
  actualizado_en: string
}

export default function MenuPage() {
  const [productos, setProductos] = useState<Producto[]>([])
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Formulario
  const [editandoId, setEditandoId] = useState<string | null>(null)
  const [nombre, setNombre] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [precio, setPrecio] = useState('')
  const [disponibleForm, setDisponibleForm] = useState(true)

  const resetForm = () => {
    setEditandoId(null)
    setNombre('')
    setDescripcion('')
    setPrecio('')
    setDisponibleForm(true)
  }

  const cargarProductos = async () => {
    setCargando(true)
    const { data, error } = await supabase
      .from('productos')
      .select('*')
      .order('nombre', { ascending: true })

    if (error) {
      console.error(error)
      setError('Error al cargar el menú')
    } else {
      setProductos(data as Producto[])
      setError(null)
    }
    setCargando(false)
  }

  useEffect(() => {
    cargarProductos()
  }, [])

  const handleGuardar = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!nombre.trim() || !precio.trim()) return

    setGuardando(true)
    const precioNum = parseFloat(precio)

    if (isNaN(precioNum)) {
      setError('El precio debe ser un número válido')
      setGuardando(false)
      return
    }

    if (editandoId) {
      const { error } = await supabase
        .from('productos')
        .update({
          nombre: nombre.trim(),
          descripcion: descripcion.trim() || null,
          precio: precioNum,
          disponible: disponibleForm,
          actualizado_en: new Date().toISOString(),
        })
        .eq('id', editandoId)

      if (error) {
        console.error(error)
        setError('Error al actualizar el producto')
      } else {
        await cargarProductos()
        resetForm()
      }
    } else {
      const { error } = await supabase.from('productos').insert({
        nombre: nombre.trim(),
        descripcion: descripcion.trim() || null,
        precio: precioNum,
        disponible: disponibleForm,
      })

      if (error) {
        console.error(error)
        setError('Error al crear el producto')
      } else {
        await cargarProductos()
        resetForm()
      }
    }

    setGuardando(false)
  }

  const handleEditar = (p: Producto) => {
    setEditandoId(p.id)
    setNombre(p.nombre)
    setDescripcion(p.descripcion || '')
    setPrecio(p.precio.toString())
    setDisponibleForm(p.disponible)
  }

  const handleEliminar = async (id: string) => {
    if (!confirm('¿Eliminar este producto del menú?')) return
    const { error } = await supabase.from('productos').delete().eq('id', id)
    if (error) {
      console.error(error)
      setError('Error al eliminar el producto')
    } else {
      await cargarProductos()
    }
  }

  const toggleDisponible = async (p: Producto) => {
    const { error } = await supabase
      .from('productos')
      .update({
        disponible: !p.disponible,
        actualizado_en: new Date().toISOString(),
      })
      .eq('id', p.id)

    if (error) {
      console.error(error)
      setError('No se pudo actualizar disponibilidad')
    } else {
      setProductos((prev) =>
        prev.map((x) =>
          x.id === p.id ? { ...x, disponible: !x.disponible } : x
        )
      )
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
              NexusChat · Menú
            </h1>
            <p className="text-xs text-slate-400">
              Gestión de productos y disponibilidad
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
          <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-950 font-semibold">
            Menú
          </span>
          <Link
            href="/chatbot"
            className="px-3 py-1 rounded-full border border-slate-700 text-slate-200 hover:border-slate-400"
          >
            Chatbot
          </Link>
        </nav>
      </header>

      <main className="flex-1 flex flex-col md:flex-row gap-0 md:gap-6 px-4 md:px-8 py-6">
        {/* Columna izquierda: lista de productos */}
        <section className="flex-1 bg-slate-950/40 border border-slate-800/80 rounded-2xl p-4 md:p-5 shadow-lg shadow-slate-950/40">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-400">
                Menú del local
              </h2>
              <p className="text-xs text-slate-500">
                Activa o desactiva productos según la disponibilidad real.
              </p>
            </div>
            <span className="text-[11px] text-slate-500">
              Total: {productos.length}
            </span>
          </div>

          {cargando ? (
            <div className="h-40 flex items-center justify-center text-xs text-slate-400">
              Cargando productos…
            </div>
          ) : productos.length === 0 ? (
            <div className="h-40 flex items-center justify-center text-xs text-slate-500 text-center">
              Aún no hay productos en el menú. Agrega algunos en el panel
              derecho.
            </div>
          ) : (
            <div className="space-y-3 max-h-[70vh] overflow-y-auto pr-1">
              {productos.map((p) => (
                <div
                  key={p.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-3 hover:border-emerald-500/40 transition-all"
                >
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="text-sm font-semibold">{p.nombre}</h3>
                      <span
                        className={`px-2 py-[2px] text-[10px] rounded-full border ${
                          p.disponible
                            ? 'bg-emerald-900/50 text-emerald-300 border-emerald-500/60'
                            : 'bg-slate-800 text-slate-400 border-slate-600'
                        }`}
                      >
                        {p.disponible ? 'Disponible' : 'No disponible'}
                      </span>
                    </div>
                    {p.descripcion && (
                      <p className="text-xs text-slate-400 mb-1">
                        {p.descripcion}
                      </p>
                    )}
                    <p className="text-xs font-semibold text-emerald-300">
                      ${p.precio.toLocaleString('es-CL', {
                        minimumFractionDigits: 0,
                      })}
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-2 text-xs">
                    {/* Switch disponibilidad */}
                    <button
                      onClick={() => toggleDisponible(p)}
                      className={`w-14 h-7 rounded-full flex items-center px-1 border text-[10px] transition-all ${
                        p.disponible
                          ? 'bg-emerald-500/90 border-emerald-400 justify-end text-slate-950'
                          : 'bg-slate-800 border-slate-600 justify-start text-slate-300'
                      }`}
                    >
                      <span className="h-5 w-5 rounded-full bg-slate-950 shadow" />
                    </button>

                    <div className="flex gap-2">
                      <button
                        onClick={() => handleEditar(p)}
                        className="px-2 py-[3px] rounded-md border border-slate-600 hover:border-slate-300 text-slate-200"
                      >
                        Editar
                      </button>
                      <button
                        onClick={() => handleEliminar(p.id)}
                        className="px-2 py-[3px] rounded-md border border-rose-700 text-rose-300 hover:bg-rose-900/50"
                      >
                        Eliminar
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {error && (
            <p className="mt-3 text-[11px] text-rose-400 bg-rose-900/40 border border-rose-700/60 rounded-lg px-3 py-2">
              {error}
            </p>
          )}
        </section>

        
        <aside className="mt-6 md:mt-0 md:w-80 bg-slate-950/40 border border-slate-800/80 rounded-2xl p-4 md:p-5 shadow-lg shadow-slate-950/40">
          <h2 className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-400 mb-4">
            {editandoId ? 'Editar producto' : 'Nuevo producto'}
          </h2>

          <form onSubmit={handleGuardar} className="space-y-3 text-xs">
            <div>
              <label className="block mb-1 text-slate-300">Nombre</label>
              <input
                className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/70"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej: Gyosa, Sushi 30 piezas..."
              />
            </div>

            <div>
              <label className="block mb-1 text-slate-300">Descripción</label>
              <textarea
                className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/70"
                rows={3}
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                placeholder="Ingredientes, tamaño, acompañamientos..."
              />
            </div>

            <div>
              <label className="block mb-1 text-slate-300">Precio (CLP)</label>
              <input
                className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/70"
                value={precio}
                onChange={(e) => setPrecio(e.target.value)}
                placeholder="Ej: 12990"
              />
            </div>

            <div className="flex items-center justify-between mt-2">
              <span className="text-slate-300">Disponible</span>
              <button
                type="button"
                onClick={() => setDisponibleForm((v) => !v)}
                className={`w-14 h-7 rounded-full flex items-center px-1 border text-[10px] transition-all ${
                  disponibleForm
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
                disabled={guardando}
                className="flex-1 px-3 py-2 rounded-lg bg-gradient-to-br from-emerald-500 to-cyan-500 text-slate-950 font-semibold shadow-lg shadow-emerald-500/40 disabled:opacity-40"
              >
                {editandoId ? 'Actualizar' : 'Agregar al menú'}
              </button>
              {editandoId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-3 py-2 rounded-lg border border-slate-700 text-slate-200 hover:border-slate-400"
                >
                  Cancelar
                </button>
              )}
            </div>
          </form>
        </aside>
      </main>
    </div>
  )
}
