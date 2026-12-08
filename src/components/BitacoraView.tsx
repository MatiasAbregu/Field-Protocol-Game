import React, { useMemo, useState } from 'react';
import { BookOpen, Plus, Search, Trash2, X } from 'lucide-react';
import type { FichaBitacora, RamaCientifica, TipoBitacora } from '../types.ts';
import { generateUuid } from '../utils/storage.ts';

interface BitacoraViewProps {
  bitacora: FichaBitacora[];
  capituloActual: number;
  onAddManualEntry: (ficha: FichaBitacora) => void;
  onDeleteEntry: (id: string) => void;
}

const BRANCH_FILTERS: ('Todas' | RamaCientifica)[] = ['Todas', 'Química', 'Física', 'Biología'];
const TYPE_FILTERS: ('Todos' | TipoBitacora)[] = ['Todos', 'Fórmula', 'Molécula', 'Elemento', 'Ley/Concepto'];

const BRANCH_COLOR_TEXT: Record<RamaCientifica, string> = {
  Química: 'text-emerald-400',
  Física: 'text-cyan-400',
  Biología: 'text-amber-400',
};

export function BitacoraView({
  bitacora,
  capituloActual,
  onAddManualEntry,
  onDeleteEntry,
}: BitacoraViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [branchFilter, setBranchFilter] = useState<'Todas' | RamaCientifica>('Todas');
  const [typeFilter, setTypeFilter] = useState<'Todos' | TipoBitacora>('Todos');
  const [showManualForm, setShowManualForm] = useState(false);

  const [manualTipo, setManualTipo] = useState<TipoBitacora>('Ley/Concepto');
  const [manualRama, setManualRama] = useState<RamaCientifica>('Química');
  const [manualNombre, setManualNombre] = useState('');
  const [manualExpresion, setManualExpresion] = useState('');
  const [manualExplicacion, setManualExplicacion] = useState('');
  const [manualUso, setManualUso] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const filteredEntries = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return bitacora.filter((entry) => {
      if (branchFilter !== 'Todas' && entry.rama !== branchFilter) return false;
      if (typeFilter !== 'Todos' && entry.tipo !== typeFilter) return false;
      if (!query) return true;
      return (
        entry.nombre.toLowerCase().includes(query) ||
        entry.expresion.toLowerCase().includes(query) ||
        entry.explicacion.toLowerCase().includes(query) ||
        entry.usoCotidiano.toLowerCase().includes(query)
      );
    });
  }, [bitacora, searchQuery, branchFilter, typeFilter]);

  const handleCreateManual = (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);

    if (!manualNombre.trim() || !manualExpresion.trim() || !manualExplicacion.trim() || !manualUso.trim()) {
      setFormError('Completá todos los campos para guardar el apunte en la bitácora.');
      return;
    }

    onAddManualEntry({
      id: generateUuid(),
      tipo: manualTipo,
      nombre: manualNombre.trim(),
      expresion: manualExpresion.trim(),
      explicacion: manualExplicacion.trim(),
      usoCotidiano: manualUso.trim(),
      rama: manualRama,
      capitulo: capituloActual,
    });

    setManualNombre('');
    setManualExpresion('');
    setManualExplicacion('');
    setManualUso('');
    setShowManualForm(false);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-mono tabular-nums text-slate-400">
            Registros Desbloqueados: {bitacora.length}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-50">
            Bitácora Científica
          </h2>
          <p className="text-sm text-slate-300">
            Ayuda-memoria vivo de fórmulas, moléculas, elementos y leyes validados en campo.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowManualForm((prev) => !prev)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
        >
          {showManualForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          <span>{showManualForm ? 'Cerrar Formulario' : 'Añadir Apunte Manual'}</span>
        </button>
      </header>

      {showManualForm && (
        <form
          onSubmit={handleCreateManual}
          className="bg-slate-900 border border-cyan-900/60 rounded-xl p-6 space-y-4"
        >
          <h3 className="font-display text-base font-semibold text-slate-100">
            Nuevo Apunte Personal
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="manual-rama" className="block text-xs font-medium text-slate-300">
                Disciplina
              </label>
              <select
                id="manual-rama"
                value={manualRama}
                onChange={(e) => setManualRama(e.target.value as RamaCientifica)}
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2.5 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
              >
                <option value="Química">Química</option>
                <option value="Física">Física</option>
                <option value="Biología">Biología</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="manual-tipo" className="block text-xs font-medium text-slate-300">
                Tipo de Registro
              </label>
              <select
                id="manual-tipo"
                value={manualTipo}
                onChange={(e) => setManualTipo(e.target.value as TipoBitacora)}
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2.5 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
              >
                <option value="Fórmula">Fórmula</option>
                <option value="Molécula">Molécula</option>
                <option value="Elemento">Elemento</option>
                <option value="Ley/Concepto">Ley/Concepto</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="manual-nombre" className="block text-xs font-medium text-slate-300">
                Nombre del Concepto o Compuesto
              </label>
              <input
                id="manual-nombre"
                type="text"
                value={manualNombre}
                onChange={(e) => setManualNombre(e.target.value)}
                placeholder="Ej: Molaridad"
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2.5 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="manual-expresion" className="block text-xs font-medium text-slate-300">
                Fórmula, Ecuación o Símbolo
              </label>
              <input
                id="manual-expresion"
                type="text"
                value={manualExpresion}
                onChange={(e) => setManualExpresion(e.target.value)}
                placeholder="Ej: M = n / V(L)"
                className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2.5 font-mono text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="manual-explicacion" className="block text-xs font-medium text-slate-300">
              Explicación Directa y Variables
            </label>
            <textarea
              id="manual-explicacion"
              rows={2}
              value={manualExplicacion}
              onChange={(e) => setManualExplicacion(e.target.value)}
              placeholder="Qué describe y qué representa cada variable o mecanismo..."
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2.5 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="manual-uso" className="block text-xs font-medium text-slate-300">
              Dónde se aplica en el día a día
            </label>
            <textarea
              id="manual-uso"
              rows={2}
              value={manualUso}
              onChange={(e) => setManualUso(e.target.value)}
              placeholder="Ejemplo cotidiano concreto..."
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-3 py-2.5 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          {formError && <p className="text-xs text-rose-300">{formError}</p>}

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowManualForm(false)}
              className="px-4 py-2 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-lg text-xs font-semibold bg-cyan-500 hover:bg-cyan-400 text-slate-950 transition-colors"
            >
              Guardar en Bitácora
            </button>
          </div>
        </form>
      )}

      <section
        aria-label="Filtros y búsqueda"
        className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-4"
      >
        <div className="relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar por nombre, fórmula, explicación o uso cotidiano..."
            className="w-full rounded-lg bg-slate-950 border border-slate-800 pl-10 pr-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
          />
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg">
            {BRANCH_FILTERS.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setBranchFilter(option)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  branchFilter === option
                    ? 'bg-slate-800 text-cyan-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {option}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-950 border border-slate-800 rounded-lg">
            {TYPE_FILTERS.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setTypeFilter(option)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  typeFilter === option
                    ? 'bg-slate-800 text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        </div>
      </section>

      {filteredEntries.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-12 text-center space-y-3">
          <BookOpen className="h-8 w-8 text-slate-500 mx-auto" />
          <h3 className="font-display text-base font-semibold text-slate-200">
            {bitacora.length === 0
              ? 'Todavía no hay descubrimientos registrados'
              : 'Ninguna ficha coincide con tu búsqueda'}
          </h3>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            {bitacora.length === 0
              ? 'Superá tu primer capítulo en Misión Activa para desbloquear automáticamente fichas científicas, o añadí un apunte propio.'
              : 'Probá limpiando el buscador o cambiando los filtros de disciplina y tipo.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {filteredEntries.map((ficha) => (
            <article
              key={ficha.id}
              className="bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col justify-between gap-4"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className={`font-semibold ${BRANCH_COLOR_TEXT[ficha.rama]}`}>
                        {ficha.rama}
                      </span>
                      <span className="text-slate-600" aria-hidden="true">·</span>
                      <span className="text-slate-400">{ficha.tipo}</span>
                      <span className="text-slate-600" aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums text-slate-400">
                        Cap. {String(ficha.capitulo).padStart(2, '0')}
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-semibold text-slate-50">
                      {ficha.nombre}
                    </h3>
                  </div>

                  {pendingDeleteId === ficha.id ? (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteEntry(ficha.id);
                          setPendingDeleteId(null);
                        }}
                        className="px-2.5 py-1 rounded text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white"
                      >
                        Eliminar
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDeleteId(null)}
                        className="px-2.5 py-1 rounded text-xs bg-slate-800 hover:bg-slate-700 text-slate-300"
                      >
                        No
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setPendingDeleteId(ficha.id)}
                      className="p-1.5 rounded-md text-slate-500 hover:text-rose-400 hover:bg-slate-800 transition-colors shrink-0"
                      aria-label={`Eliminar ${ficha.nombre}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <div className="rounded-lg bg-slate-950 border border-slate-800 px-4 py-3 font-mono text-sm text-cyan-200 overflow-x-auto">
                  {ficha.expresion}
                </div>

                <p className="text-sm leading-relaxed text-slate-300">{ficha.explicacion}</p>
              </div>

              <div className="rounded-lg bg-slate-950/70 border border-slate-800/80 p-4 space-y-1.5">
                <p className="text-xs font-semibold text-slate-200">
                  🌍 Dónde lo usás en tu día a día
                </p>
                <p className="text-sm leading-relaxed text-slate-300">{ficha.usoCotidiano}</p>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
