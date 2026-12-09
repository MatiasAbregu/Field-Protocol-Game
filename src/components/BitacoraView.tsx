import React, { useMemo, useState } from 'react';
import { Atom, Check, ChevronDown, ChevronUp, Dna, FlaskConical, Pencil, Plus, Search, Sigma, Trash2, X } from 'lucide-react';
import type { FichaBitacora, RamaCientifica, TipoBitacora } from '../types.ts';
import { generateUuid } from '../utils/storage.ts';
import { DisciplineMotif, PlateCorners, extractSpecimenSymbol } from './SpecimenPlate.tsx';

interface BitacoraViewProps {
  bitacora: FichaBitacora[];
  capituloActual: number;
  onAddManualEntry: (ficha: FichaBitacora) => void;
  onUpdateEntryCategory: (id: string, nextRama: RamaCientifica, nextTipo: TipoBitacora) => void;
  onDeleteEntry: (id: string) => void;
}

const BRANCH_FILTERS: ('Todas' | RamaCientifica)[] = [
  'Todas',
  'Química',
  'Física',
  'Biología',
  'Matemáticas',
];
const TYPE_FILTERS: ('Todos' | TipoBitacora)[] = ['Todos', 'Fórmula', 'Molécula', 'Elemento', 'Ley/Concepto'];

const BRANCH_STYLE: Record<
  RamaCientifica,
  {
    text: string;
    corner: string;
    topGlow: string;
    crestBg: string;
    motif: string;
    formulaText: string;
  }
> = {
  Química: {
    text: 'text-emerald-400',
    corner: 'text-emerald-400/50',
    topGlow: 'from-transparent via-emerald-400/55 to-transparent',
    crestBg: 'bg-emerald-950/35 border-emerald-500/30 text-emerald-200',
    motif: 'text-emerald-400',
    formulaText: 'text-emerald-200',
  },
  Física: {
    text: 'text-sky-400',
    corner: 'text-sky-400/50',
    topGlow: 'from-transparent via-sky-400/55 to-transparent',
    crestBg: 'bg-sky-950/35 border-sky-500/30 text-sky-200',
    motif: 'text-sky-400',
    formulaText: 'text-sky-200',
  },
  Biología: {
    text: 'text-amber-400',
    corner: 'text-amber-400/50',
    topGlow: 'from-transparent via-amber-400/55 to-transparent',
    crestBg: 'bg-amber-950/35 border-amber-500/30 text-amber-200',
    motif: 'text-amber-400',
    formulaText: 'text-amber-200',
  },
  Matemáticas: {
    text: 'text-violet-400',
    corner: 'text-violet-400/50',
    topGlow: 'from-transparent via-violet-400/55 to-transparent',
    crestBg: 'bg-violet-950/35 border-violet-500/30 text-violet-200',
    motif: 'text-violet-400',
    formulaText: 'text-violet-200',
  },
};

const BRANCH_ICON: Record<RamaCientifica, React.ComponentType<{ className?: string }>> = {
  Química: FlaskConical,
  Física: Atom,
  Biología: Dna,
  Matemáticas: Sigma,
};

export function BitacoraView({
  bitacora,
  capituloActual,
  onAddManualEntry,
  onUpdateEntryCategory,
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
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [editRama, setEditRama] = useState<RamaCientifica>('Química');
  const [editTipo, setEditTipo] = useState<TipoBitacora>('Ley/Concepto');
  const [compactCards, setCompactCards] = useState(true);
  const [expandedCardIds, setExpandedCardIds] = useState<Record<string, boolean>>({});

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
            Registros desbloqueados: {bitacora.length}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-50">
            Bitácora científica
          </h2>
          <p className="text-sm text-slate-300">
            Archivo vivo de elementos, moléculas, fórmulas y leyes desbloqueados en el laboratorio.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setCompactCards((prev) => !prev);
              setExpandedCardIds({});
            }}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-[#0d141d] hover:bg-[#141f2c] text-slate-200 border border-[#1d2b3a] font-medium text-xs transition-colors whitespace-nowrap"
          >
            {compactCards ? (
              <>
                <ChevronDown className="h-3.5 w-3.5 text-teal-400" />
                <span>Ver todas completas</span>
              </>
            ) : (
              <>
                <ChevronUp className="h-3.5 w-3.5 text-teal-400" />
                <span>Vista compacta</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowManualForm((prev) => !prev)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 font-semibold text-xs transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400"
          >
            {showManualForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            <span>{showManualForm ? 'Cerrar formulario' : 'Añadir apunte manual'}</span>
          </button>
        </div>
      </header>

      {showManualForm && (
        <form
          onSubmit={handleCreateManual}
          className="lab-plate rounded-lg p-6 space-y-4 overflow-hidden"
        >
          <PlateCorners />
          <h3 className="font-display text-base font-semibold text-slate-100">
            Nuevo apunte personal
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
                className="w-full rounded-lg bg-[#070b10] border border-[#1d2b3a] px-3 py-2.5 text-sm text-slate-100 focus:border-teal-500 focus:outline-none"
              >
                <option value="Química">Química</option>
                <option value="Física">Física</option>
                <option value="Biología">Biología</option>
                <option value="Matemáticas">Matemáticas</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="manual-tipo" className="block text-xs font-medium text-slate-300">
                Tipo de registro
              </label>
              <select
                id="manual-tipo"
                value={manualTipo}
                onChange={(e) => setManualTipo(e.target.value as TipoBitacora)}
                className="w-full rounded-lg bg-[#070b10] border border-[#1d2b3a] px-3 py-2.5 text-sm text-slate-100 focus:border-teal-500 focus:outline-none"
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
                Nombre del concepto o compuesto
              </label>
              <input
                id="manual-nombre"
                type="text"
                value={manualNombre}
                onChange={(e) => setManualNombre(e.target.value)}
                placeholder="Ej: Molaridad"
                className="w-full rounded-lg bg-[#070b10] border border-[#1d2b3a] px-3 py-2.5 text-sm text-slate-100 focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="manual-expresion" className="block text-xs font-medium text-slate-300">
                Fórmula, ecuación o símbolo
              </label>
              <input
                id="manual-expresion"
                type="text"
                value={manualExpresion}
                onChange={(e) => setManualExpresion(e.target.value)}
                placeholder="Ej: M = n / V(L)"
                className="w-full rounded-lg bg-[#070b10] border border-[#1d2b3a] px-3 py-2.5 font-mono text-sm text-slate-100 focus:border-teal-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="manual-explicacion" className="block text-xs font-medium text-slate-300">
              Explicación directa y variables
            </label>
            <textarea
              id="manual-explicacion"
              rows={2}
              value={manualExplicacion}
              onChange={(e) => setManualExplicacion(e.target.value)}
              placeholder="Qué describe y qué representa cada variable o mecanismo..."
              className="w-full rounded-lg bg-[#070b10] border border-[#1d2b3a] px-3 py-2.5 text-sm text-slate-100 focus:border-teal-500 focus:outline-none"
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
              className="w-full rounded-lg bg-[#070b10] border border-[#1d2b3a] px-3 py-2.5 text-sm text-slate-100 focus:border-teal-500 focus:outline-none"
            />
          </div>

          {formError && <p className="text-xs text-rose-300">{formError}</p>}

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowManualForm(false)}
              className="px-4 py-2 rounded-lg text-xs font-medium bg-[#15202e] hover:bg-[#1e2d40] text-slate-200 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-lg text-xs font-semibold bg-teal-500 hover:bg-teal-400 text-slate-950 transition-colors"
            >
              Guardar en bitácora
            </button>
          </div>
        </form>
      )}

      <section
        aria-label="Filtros y búsqueda"
        className="lab-plate rounded-lg p-4 space-y-4"
      >
        <div className="relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar por nombre, fórmula, explicación o uso cotidiano..."
            className="w-full rounded-lg bg-[#070b10] border border-[#1d2b3a] pl-10 pr-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-teal-500 focus:outline-none"
          />
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#070b10] border border-[#1d2b3a] rounded-lg">
            {BRANCH_FILTERS.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setBranchFilter(option)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  branchFilter === option
                    ? 'bg-[#15202e] text-teal-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {option}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#070b10] border border-[#1d2b3a] rounded-lg">
            {TYPE_FILTERS.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setTypeFilter(option)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  typeFilter === option
                    ? 'bg-[#15202e] text-slate-100'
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
        <div className="lab-plate rounded-lg p-12 text-center space-y-3">
          <PlateCorners />
          <Atom className="h-8 w-8 text-teal-500/70 mx-auto" />
          <h3 className="font-display text-base font-semibold text-slate-200">
            {bitacora.length === 0
              ? 'Todavía no hay descubrimientos registrados'
              : 'Ninguna ficha coincide con tu búsqueda'}
          </h3>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            {bitacora.length === 0
              ? 'Cada capítulo que superes irá desbloqueando progresivamente elementos químicos, moléculas, fórmulas y leyes en esta bitácora.'
              : 'Probá limpiando el buscador o cambiando los filtros de disciplina y tipo.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {filteredEntries.map((ficha) => {
            const BranchIcon = BRANCH_ICON[ficha.rama];
            const style = BRANCH_STYLE[ficha.rama];
            const symbol = extractSpecimenSymbol(ficha.expresion, ficha.nombre, ficha.tipo);
            const isExpanded = !compactCards || Boolean(expandedCardIds[ficha.id]);

            return (
              <article
                key={ficha.id}
                className="lab-plate lab-plate-interactive rounded-lg overflow-hidden flex flex-col justify-between group"
              >
                <div
                  aria-hidden="true"
                  className={`h-[2px] w-full bg-gradient-to-r ${style.topGlow}`}
                />
                <PlateCorners toneClass={style.corner} />

                <div className="px-6 pt-5 pb-4 flex items-start justify-between gap-4">
                  <div className="flex items-start gap-4 min-w-0">
                    <div
                      aria-hidden="true"
                      className={`relative w-12 h-12 rounded-md border flex items-center justify-center shrink-0 overflow-hidden ${style.crestBg}`}
                    >
                      <span className="font-mono text-sm font-semibold tracking-tight truncate px-1">
                        {symbol}
                      </span>
                    </div>

                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className={`inline-flex items-center gap-1 font-medium ${style.text}`}>
                          <BranchIcon className="h-3.5 w-3.5 shrink-0" />
                          <span>{ficha.rama}</span>
                        </span>
                        <span className="text-slate-600" aria-hidden="true">·</span>
                        <span className="text-slate-400">{ficha.tipo}</span>
                        <span className="text-slate-600" aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-slate-400">
                          Cap. {String(ficha.capitulo).padStart(2, '0')}
                        </span>
                      </div>
                      <h3 className="font-display text-lg font-semibold text-slate-50 leading-snug">
                        {ficha.nombre}
                      </h3>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {pendingDeleteId === ficha.id ? (
                      <div className="flex items-center gap-1.5">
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
                          className="px-2.5 py-1 rounded text-xs bg-[#15202e] hover:bg-[#1e2d40] text-slate-300"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            if (editingEntryId === ficha.id) {
                              setEditingEntryId(null);
                            } else {
                              setEditingEntryId(ficha.id);
                              setEditRama(ficha.rama);
                              setEditTipo(ficha.tipo);
                              setPendingDeleteId(null);
                            }
                          }}
                          className={`p-1.5 rounded-md transition-colors shrink-0 ${
                            editingEntryId === ficha.id
                              ? 'text-teal-300 bg-[#15202e]'
                              : 'text-slate-500 hover:text-teal-300 hover:bg-[#15202e]'
                          }`}
                          aria-label={`Cambiar categoría de ${ficha.nombre}`}
                          title="Cambiar categoría"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPendingDeleteId(ficha.id);
                            setEditingEntryId(null);
                          }}
                          className="p-1.5 rounded-md text-slate-500 hover:text-rose-400 hover:bg-[#15202e] transition-colors shrink-0"
                          aria-label={`Eliminar ${ficha.nombre}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {editingEntryId === ficha.id && (
                  <div className="px-6 py-3 bg-[#08101a] border-t border-[#172433] flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <label htmlFor={`edit-rama-${ficha.id}`} className="text-xs text-slate-400">
                        Categoría:
                      </label>
                      <select
                        id={`edit-rama-${ficha.id}`}
                        value={editRama}
                        onChange={(e) => setEditRama(e.target.value as RamaCientifica)}
                        className="rounded bg-[#060a10] border border-[#1d2b3a] px-2.5 py-1 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
                      >
                        <option value="Química">Química</option>
                        <option value="Física">Física</option>
                        <option value="Biología">Biología</option>
                        <option value="Matemáticas">Matemáticas</option>
                      </select>

                      <select
                        aria-label={`Tipo de ficha para ${ficha.nombre}`}
                        value={editTipo}
                        onChange={(e) => setEditTipo(e.target.value as TipoBitacora)}
                        className="rounded bg-[#060a10] border border-[#1d2b3a] px-2.5 py-1 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
                      >
                        <option value="Fórmula">Fórmula</option>
                        <option value="Molécula">Molécula</option>
                        <option value="Elemento">Elemento</option>
                        <option value="Ley/Concepto">Ley/Concepto</option>
                      </select>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateEntryCategory(ficha.id, editRama, editTipo);
                          setEditingEntryId(null);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold bg-teal-500 hover:bg-teal-400 text-slate-950 transition-colors"
                      >
                        <Check className="h-3 w-3" />
                        <span>Guardar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingEntryId(null)}
                        className="px-2.5 py-1 rounded text-xs bg-[#15202e] hover:bg-[#1e2d40] text-slate-300"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                )}

                <div className="relative bg-[#060a10]/90 border-y border-[#172433] px-6 py-4 lab-ruler-ticks overflow-hidden">
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute -right-2 top-1/2 -translate-y-1/2 opacity-[0.11] transition-opacity duration-200 group-hover:opacity-[0.2] ${style.motif}`}
                  >
                    <DisciplineMotif rama={ficha.rama} className="w-20 h-20" />
                  </div>
                  <p className={`relative z-10 font-mono text-sm sm:text-[15px] leading-relaxed break-words pr-12 ${style.formulaText}`}>
                    {ficha.expresion}
                  </p>
                </div>

                <div className="px-6 py-5 space-y-4 flex-1 flex flex-col justify-between">
                  <div className="space-y-4">
                    <p
                      className={`text-sm leading-relaxed text-slate-200 ${
                        isExpanded ? '' : 'line-clamp-2'
                      }`}
                    >
                      {ficha.explicacion}
                    </p>

                    {isExpanded && (
                      <div className="pt-4 border-t border-[#172433] space-y-1.5">
                        <p className={`text-xs font-medium ${style.text}`}>
                          Aplicación cotidiana
                        </p>
                        <p className="text-sm leading-relaxed text-slate-300">
                          {ficha.usoCotidiano}
                        </p>
                      </div>
                    )}
                  </div>

                  {compactCards && (
                    <div className="pt-3 border-t border-[#172433] flex justify-end">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedCardIds((prev) => ({
                            ...prev,
                            [ficha.id]: !prev[ficha.id],
                          }))
                        }
                        aria-expanded={isExpanded}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-400 hover:text-teal-300 transition-colors whitespace-nowrap"
                      >
                        {isExpanded ? (
                          <>
                            <span>Ver menos</span>
                            <ChevronUp className="h-3.5 w-3.5" />
                          </>
                        ) : (
                          <>
                            <span>Ver todo</span>
                            <ChevronDown className="h-3.5 w-3.5" />
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

