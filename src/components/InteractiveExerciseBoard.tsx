import React from 'react';
import {
  Atom,
  Check,
  FlaskConical,
  Minus,
  Pipette,
  Plus,
} from 'lucide-react';
import type {
  EjercicioInteractivo,
  MolecularBuilderState,
  RespuestaInteractiva,
} from '../types.ts';

interface InteractiveExerciseBoardProps {
  ejercicio: EjercicioInteractivo;
  respuesta: RespuestaInteractiva;
  intentoUsuario: string;
  disabled: boolean;
  onChangeRespuesta: (next: RespuestaInteractiva) => void;
  onChangeIntentoUsuario: (next: string) => void;
}

const COMMON_LAB_ATOMS = ['H', 'C', 'N', 'O', 'F', 'Cl', 'S', 'P', 'Na', 'K', 'Ca', 'Mg'];

const BOND_TYPES: MolecularBuilderState['tipoEnlace'][] = [
  'Covalente simple',
  'Covalente doble',
  'Covalente triple',
  'Covalente dativo (coordinado)',
  'Iónico',
];

export function buildInteractiveSummary(
  ejercicio: EjercicioInteractivo,
  respuesta: RespuestaInteractiva,
  intentoUsuario: string,
): { resumenInteractivo: string; combinedJustification: string; validationError: string | null } {
  if (ejercicio.tipo === 'opcion_multiple') {
    const chosen = ejercicio.opciones.find((op) => op.id === respuesta.opcionSeleccionadaId);
    if (!chosen) {
      return {
        resumenInteractivo: '',
        combinedJustification: intentoUsuario.trim(),
        validationError: 'Seleccioná una de las opciones (A, B, C o D) antes de ejecutar la solución.',
      };
    }
    if (intentoUsuario.trim().length < 5) {
      return {
        resumenInteractivo: '',
        combinedJustification: intentoUsuario.trim(),
        validationError: 'Escribí una breve justificación científica explicando tu elección.',
      };
    }
    return {
      resumenInteractivo: `Opción seleccionada: ${chosen.id}) ${chosen.texto}`,
      combinedJustification: intentoUsuario.trim(),
      validationError: null,
    };
  }

  if (ejercicio.tipo === 'constructor_molecular') {
    const m = respuesta.moleculaConstruida;
    if (!m.atomoCentral || !m.atomoPeriferico) {
      return {
        resumenInteractivo: '',
        combinedJustification: intentoUsuario.trim(),
        validationError: 'Elegí el átomo central y el átomo periférico en el constructor.',
      };
    }
    if (intentoUsuario.trim().length < 5) {
      return {
        resumenInteractivo: '',
        combinedJustification: intentoUsuario.trim(),
        validationError:
          'Agregá una explicación breve sobre los electrones de valencia, octeto o tipo de enlace armado.',
      };
    }
    const electronesAlrededorCentral = m.paresEnlazantes * 2 + m.paresLibresCentral * 2;
    const summary = [
      `Átomo central: ${m.atomoCentral}`,
      `Átomo periférico: ${m.atomoPeriferico} (cantidad: ${m.cantidadPerifericos})`,
      `Tipo de enlace seleccionado: ${m.tipoEnlace}`,
      `Electrones de valencia asignados al átomo central: ${m.electronesValenciaCentral}`,
      `Pares enlazantes compartidos: ${m.paresEnlazantes} (${m.paresEnlazantes * 2} e⁻)`,
      `Pares libres en átomo central: ${m.paresLibresCentral} (${m.paresLibresCentral * 2} e⁻)`,
      `Pares libres totales en átomos periféricos: ${m.paresLibresPerifericos}`,
      `Total de electrones en capa del átomo central dibujados: ${electronesAlrededorCentral}`,
      `Carga formal/neta declarada: ${m.cargaNeta > 0 ? `+${m.cargaNeta}` : m.cargaNeta}`,
    ].join('\n');

    return {
      resumenInteractivo: summary,
      combinedJustification: intentoUsuario.trim(),
      validationError: null,
    };
  }

  if (ejercicio.tipo === 'armado_formula') {
    const filledBlocks = ejercicio.bloquesFormula.map((b) => ({
      etiqueta: b.etiqueta,
      valor: (respuesta.camposFormula[b.id] ?? '').trim(),
      unidad: b.unidadSugerida,
    }));
    const hasAtLeastOne = filledBlocks.some((b) => b.valor.length > 0);
    if (!hasAtLeastOne) {
      return {
        resumenInteractivo: '',
        combinedJustification: intentoUsuario.trim(),
        validationError: 'Completá al menos los campos de la ecuación o fórmula antes de enviar.',
      };
    }
    if (intentoUsuario.trim().length < 5) {
      return {
        resumenInteractivo: '',
        combinedJustification: intentoUsuario.trim(),
        validationError: 'Detallá tu despeje y paso a paso debajo de los bloques de fórmula.',
      };
    }

    const summary = filledBlocks
      .map(
        (b) =>
          `${b.etiqueta}${b.unidad ? ` (${b.unidad})` : ''}: ${b.valor || '(sin completar)'}`,
      )
      .join('\n');

    return {
      resumenInteractivo: summary,
      combinedJustification: intentoUsuario.trim(),
      validationError: null,
    };
  }

  // desarrollo_libre
  const secciones = ejercicio.aspectosDesarrollo
    .map((aspecto, idx) => {
      const val = (respuesta.seccionesDesarrollo[String(idx)] ?? '').trim();
      return val ? `${aspecto}:\n${val}` : '';
    })
    .filter(Boolean);

  const combined = [...secciones, intentoUsuario.trim()].filter(Boolean).join('\n\n');
  if (combined.length < 8) {
    return {
      resumenInteractivo: '',
      combinedJustification: combined,
      validationError: 'Completá los apartados de análisis científico antes de ejecutar la solución.',
    };
  }

  return {
    resumenInteractivo: secciones.join('\n\n'),
    combinedJustification: combined,
    validationError: null,
  };
}

function StepperControl({
  label,
  value,
  min,
  max,
  disabled,
  formatValue,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  disabled: boolean;
  formatValue?: (val: number) => string;
  onChange: (next: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-2 border-b border-[#172433] last:border-b-0">
      <span className="text-xs text-slate-300 leading-snug">{label}</span>
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          disabled={disabled || value <= min}
          onClick={() => onChange(Math.max(min, value - 1))}
          aria-label={`Disminuir ${label}`}
          className="w-8 h-8 rounded bg-[#070b10] border border-[#1d2b3a] text-slate-200 hover:bg-[#15202e] disabled:opacity-35 disabled:pointer-events-none flex items-center justify-center transition-colors"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <span className="w-9 text-center font-mono text-sm font-semibold tabular-nums text-teal-300">
          {formatValue ? formatValue(value) : value}
        </span>
        <button
          type="button"
          disabled={disabled || value >= max}
          onClick={() => onChange(Math.min(max, value + 1))}
          aria-label={`Aumentar ${label}`}
          className="w-8 h-8 rounded bg-[#070b10] border border-[#1d2b3a] text-slate-200 hover:bg-[#15202e] disabled:opacity-35 disabled:pointer-events-none flex items-center justify-center transition-colors"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

function LiveLewisCanvas({ state }: { state: MolecularBuilderState }) {
  const cx = 160;
  const cy = 120;
  const radius = 78;

  const angleMap: Record<number, number[]> = {
    1: [0],
    2: [180, 0],
    3: [-90, 30, 150],
    4: [-90, 0, 90, 180],
  };

  const angles = angleMap[state.cantidadPerifericos] || angleMap[2];

  const lonePairSlots = [
    { dx: 0, dy: -28, vert: false },
    { dx: 0, dy: 28, vert: false },
    { dx: -28, dy: 0, vert: true },
    { dx: 28, dy: 0, vert: true },
  ];

  const isIonic = state.tipoEnlace === 'Iónico';
  const isDative = state.tipoEnlace === 'Covalente dativo (coordinado)';
  const bondOrder =
    state.tipoEnlace === 'Covalente triple'
      ? 3
      : state.tipoEnlace === 'Covalente doble'
        ? 2
        : 1;

  const centralTotalElectrons = state.paresEnlazantes * 2 + state.paresLibresCentral * 2;
  const periphLonePerAtom =
    state.cantidadPerifericos > 0
      ? Math.floor(state.paresLibresPerifericos / state.cantidadPerifericos)
      : 0;

  return (
    <div className="bg-[#05090e] border border-[#1b2938] rounded-lg overflow-hidden flex flex-col justify-between h-full">
      <div className="px-4 py-2.5 border-b border-[#172433] flex items-center justify-between gap-2 text-xs text-slate-400">
        <span className="inline-flex items-center gap-1.5 font-medium text-teal-300">
          <Atom className="h-3.5 w-3.5" />
          <span>Vista previa de estructura</span>
        </span>
        <span className="font-mono tabular-nums text-slate-400">{state.tipoEnlace}</span>
      </div>

      <div className="flex-1 flex items-center justify-center p-3 min-h-[220px]">
        <svg viewBox="0 0 320 240" className="w-full max-w-[340px] h-auto" aria-label="Representación molecular interactiva">
          <defs>
            <marker
              id="dative-arrow"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#2dd4bf" />
            </marker>
          </defs>

          {angles.map((deg, idx) => {
            const rad = (deg * Math.PI) / 180;
            const px = cx + Math.cos(rad) * radius;
            const py = cy + Math.sin(rad) * radius;

            // Unit perpendicular vector for multiple bonds
            const nx = -Math.sin(rad);
            const ny = Math.cos(rad);
            const startX = cx + Math.cos(rad) * 23;
            const startY = cy + Math.sin(rad) * 23;
            const endX = px - Math.cos(rad) * 21;
            const endY = py - Math.sin(rad) * 21;

            const offsets =
              bondOrder === 3 ? [-5, 0, 5] : bondOrder === 2 ? [-3.5, 3.5] : [0];

            return (
              <g key={`bond-${idx}`}>
                {isIonic ? (
                  <line
                    x1={startX}
                    y1={startY}
                    x2={endX}
                    y2={endY}
                    stroke="#f59e0b"
                    strokeWidth="2"
                    strokeDasharray="4 4"
                  />
                ) : isDative ? (
                  <line
                    x1={startX}
                    y1={startY}
                    x2={endX}
                    y2={endY}
                    stroke="#2dd4bf"
                    strokeWidth="2.2"
                    markerEnd="url(#dative-arrow)"
                  />
                ) : (
                  offsets.map((off, lineIdx) => (
                    <line
                      key={lineIdx}
                      x1={startX + nx * off}
                      y1={startY + ny * off}
                      x2={endX + nx * off}
                      y2={endY + ny * off}
                      stroke={bondOrder > 1 ? '#38bdf8' : '#2dd4bf'}
                      strokeWidth="2.2"
                      strokeLinecap="round"
                    />
                  ))
                )}

                <circle
                  cx={px}
                  cy={py}
                  r="19"
                  fill="#0b1521"
                  stroke={isIonic ? '#f59e0b' : '#26415c'}
                  strokeWidth="1.5"
                />
                <text
                  x={px}
                  y={py + 4}
                  textAnchor="middle"
                  fill="#e2e8f0"
                  fontSize="13"
                  fontFamily="IBM Plex Mono, monospace"
                  fontWeight="600"
                >
                  {state.atomoPeriferico}
                </text>

                {periphLonePerAtom > 0 &&
                  Array.from({ length: Math.min(3, periphLonePerAtom) }).map((_, lpIdx) => {
                    const spreadAngle = rad + (lpIdx - (Math.min(3, periphLonePerAtom) - 1) / 2) * 0.75;
                    const lx = px + Math.cos(spreadAngle) * 25;
                    const ly = py + Math.sin(spreadAngle) * 25;
                    const tx = -Math.sin(spreadAngle) * 3;
                    const ty = Math.cos(spreadAngle) * 3;
                    return (
                      <g key={`plp-${idx}-${lpIdx}`}>
                        <circle cx={lx - tx} cy={ly - ty} r="2.2" fill="#38bdf8" />
                        <circle cx={lx + tx} cy={ly + ty} r="2.2" fill="#38bdf8" />
                      </g>
                    );
                  })}
              </g>
            );
          })}

          <circle
            cx={cx}
            cy={cy}
            r="22"
            fill="#0d1e2b"
            stroke="#2dd4bf"
            strokeWidth="1.8"
          />
          <text
            x={cx}
            y={cy + 5}
            textAnchor="middle"
            fill="#f8fafc"
            fontSize="15"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="700"
          >
            {state.atomoCentral}
          </text>

          {state.cargaNeta !== 0 && (
            <g>
              <circle cx={cx + 22} cy={cy - 20} r="10" fill="#0f2936" stroke="#2dd4bf" strokeWidth="1" />
              <text
                x={cx + 22}
                y={cy - 16}
                textAnchor="middle"
                fill="#5eead4"
                fontSize="10"
                fontFamily="IBM Plex Mono, monospace"
                fontWeight="700"
              >
                {state.cargaNeta > 0 ? `+${state.cargaNeta}` : state.cargaNeta}
              </text>
            </g>
          )}

          {lonePairSlots.slice(0, state.paresLibresCentral).map((slot, idx) => {
            const lx = cx + slot.dx;
            const ly = cy + slot.dy;
            return (
              <g key={`clp-${idx}`}>
                <circle
                  cx={slot.vert ? lx : lx - 3.5}
                  cy={slot.vert ? ly - 3.5 : ly}
                  r="2.6"
                  fill="#fbbf24"
                />
                <circle
                  cx={slot.vert ? lx : lx + 3.5}
                  cy={slot.vert ? ly + 3.5 : ly}
                  r="2.6"
                  fill="#fbbf24"
                />
              </g>
            );
          })}
        </svg>
      </div>

      <div className="px-4 py-2.5 bg-[#070c12] border-t border-[#172433] lab-ruler-ticks flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums text-slate-300">
        <span>
          Central ({state.atomoCentral}): {state.electronesValenciaCentral} e⁻ val.
        </span>
        <span className="text-teal-300">
          Capa dibujada: {centralTotalElectrons} e⁻ ({state.paresEnlazantes} enl. · {state.paresLibresCentral} lib.)
        </span>
      </div>
    </div>
  );
}

export function InteractiveExerciseBoard({
  ejercicio,
  respuesta,
  intentoUsuario,
  disabled,
  onChangeRespuesta,
  onChangeIntentoUsuario,
}: InteractiveExerciseBoardProps) {
  const modeLabel =
    ejercicio.tipo === 'opcion_multiple'
      ? 'Selección diagnóstica y justificación'
      : ejercicio.tipo === 'constructor_molecular'
        ? 'Constructor interactivo de enlaces y octetos'
        : ejercicio.tipo === 'armado_formula'
          ? 'Armado estructurado de fórmula y cálculo'
          : 'Protocolo y análisis científico';

  const mergedAtoms = Array.from(
    new Set([...(ejercicio.atomosPaleta || []), ...COMMON_LAB_ATOMS]),
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#172433]">
        <div className="inline-flex items-center gap-2 text-base font-display font-semibold text-slate-100">
          <Pipette className="h-4 w-4 text-teal-400" />
          <span>Pizarra de resolución</span>
        </div>
        <span className="text-xs font-medium text-teal-300">{modeLabel}</span>
      </div>

      <p className="text-sm sm:text-[15px] leading-relaxed text-slate-100">
        {ejercicio.preguntaGuia}
      </p>

      {ejercicio.tipo === 'opcion_multiple' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Opciones del problema">
            {ejercicio.opciones.map((opcion) => {
              const selected = respuesta.opcionSeleccionadaId === opcion.id;
              return (
                <button
                  key={opcion.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={disabled}
                  onClick={() =>
                    onChangeRespuesta({
                      ...respuesta,
                      opcionSeleccionadaId: opcion.id,
                    })
                  }
                  className={`text-left rounded-lg border p-4 transition-colors flex items-start gap-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 disabled:opacity-75 ${
                    selected
                      ? 'bg-teal-950/35 border-teal-400/70 text-slate-50'
                      : 'bg-[#060a10] border-[#1d2b3a] text-slate-300 hover:border-slate-500/60 hover:text-slate-100'
                  }`}
                >
                  <span
                    className={`w-7 h-7 rounded font-mono text-xs font-bold flex items-center justify-center shrink-0 border ${
                      selected
                        ? 'bg-teal-500 border-teal-400 text-slate-950'
                        : 'bg-[#0d141d] border-[#26384d] text-slate-300'
                    }`}
                  >
                    {selected ? <Check className="h-3.5 w-3.5" /> : opcion.id}
                  </span>
                  <span className="text-sm leading-relaxed">{opcion.texto}</span>
                </button>
              );
            })}
          </div>

          <div className="space-y-2">
            <label htmlFor="mc-justification" className="block text-xs font-medium text-slate-300">
              Justificación técnica (explicá por qué elegiste esa opción y por qué descartás las otras)
            </label>
            <textarea
              id="mc-justification"
              rows={4}
              disabled={disabled}
              value={intentoUsuario}
              onChange={(e) => onChangeIntentoUsuario(e.target.value)}
              placeholder="Fundamentá con las leyes, ecuaciones o mecanismos químicos, físicos, biológicos o matemáticos del capítulo..."
              className="w-full rounded-lg bg-[#060a10] border border-[#1d2b3a] px-4 py-3 text-sm leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-teal-500 focus:outline-none focus:ring-1 focus:ring-teal-500 disabled:opacity-75"
            />
          </div>
        </div>
      )}

      {ejercicio.tipo === 'constructor_molecular' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <div className="lg:col-span-6">
              <LiveLewisCanvas state={respuesta.moleculaConstruida} />
            </div>

            <div className="lg:col-span-6 rounded-lg bg-[#060a10] border border-[#1b2938] p-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="atom-central" className="block text-xs font-medium text-slate-300">
                    Átomo central (o especie A)
                  </label>
                  <select
                    id="atom-central"
                    disabled={disabled}
                    value={respuesta.moleculaConstruida.atomoCentral}
                    onChange={(e) =>
                      onChangeRespuesta({
                        ...respuesta,
                        moleculaConstruida: {
                          ...respuesta.moleculaConstruida,
                          atomoCentral: e.target.value,
                        },
                      })
                    }
                    className="w-full rounded bg-[#0c141f] border border-[#1d2b3a] px-3 py-2 font-mono text-sm text-slate-100 focus:border-teal-500 focus:outline-none"
                  >
                    {mergedAtoms.map((sym) => (
                      <option key={`c-${sym}`} value={sym}>
                        {sym}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="atom-perif" className="block text-xs font-medium text-slate-300">
                    Átomo periférico (o especie B)
                  </label>
                  <select
                    id="atom-perif"
                    disabled={disabled}
                    value={respuesta.moleculaConstruida.atomoPeriferico}
                    onChange={(e) =>
                      onChangeRespuesta({
                        ...respuesta,
                        moleculaConstruida: {
                          ...respuesta.moleculaConstruida,
                          atomoPeriferico: e.target.value,
                        },
                      })
                    }
                    className="w-full rounded bg-[#0c141f] border border-[#1d2b3a] px-3 py-2 font-mono text-sm text-slate-100 focus:border-teal-500 focus:outline-none"
                  >
                    {mergedAtoms.map((sym) => (
                      <option key={`p-${sym}`} value={sym}>
                        {sym}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-slate-300">
                    Átomos periféricos unidos
                  </span>
                  <div className="grid grid-cols-4 gap-1 p-1 bg-[#0c141f] border border-[#1d2b3a] rounded">
                    {[1, 2, 3, 4].map((count) => (
                      <button
                        key={count}
                        type="button"
                        disabled={disabled}
                        onClick={() =>
                          onChangeRespuesta({
                            ...respuesta,
                            moleculaConstruida: {
                              ...respuesta.moleculaConstruida,
                              cantidadPerifericos: count,
                            },
                          })
                        }
                        className={`py-1.5 rounded font-mono text-xs font-semibold transition-colors ${
                          respuesta.moleculaConstruida.cantidadPerifericos === count
                            ? 'bg-teal-500 text-slate-950'
                            : 'text-slate-300 hover:bg-[#15202e]'
                        }`}
                      >
                        {count}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="bond-type" className="block text-xs font-medium text-slate-300">
                    Tipo de enlace
                  </label>
                  <select
                    id="bond-type"
                    disabled={disabled}
                    value={respuesta.moleculaConstruida.tipoEnlace}
                    onChange={(e) =>
                      onChangeRespuesta({
                        ...respuesta,
                        moleculaConstruida: {
                          ...respuesta.moleculaConstruida,
                          tipoEnlace: e.target.value as MolecularBuilderState['tipoEnlace'],
                        },
                      })
                    }
                    className="w-full rounded bg-[#0c141f] border border-[#1d2b3a] px-3 py-2 text-xs sm:text-sm text-slate-100 focus:border-teal-500 focus:outline-none"
                  >
                    {BOND_TYPES.map((bt) => (
                      <option key={bt} value={bt}>
                        {bt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-1">
                <StepperControl
                  label="Electrones de valencia en átomo central"
                  value={respuesta.moleculaConstruida.electronesValenciaCentral}
                  min={0}
                  max={8}
                  disabled={disabled}
                  onChange={(val) =>
                    onChangeRespuesta({
                      ...respuesta,
                      moleculaConstruida: {
                        ...respuesta.moleculaConstruida,
                        electronesValenciaCentral: val,
                      },
                    })
                  }
                />
                <StepperControl
                  label="Pares compartidos (enlazantes)"
                  value={respuesta.moleculaConstruida.paresEnlazantes}
                  min={0}
                  max={4}
                  disabled={disabled}
                  onChange={(val) =>
                    onChangeRespuesta({
                      ...respuesta,
                      moleculaConstruida: {
                        ...respuesta.moleculaConstruida,
                        paresEnlazantes: val,
                      },
                    })
                  }
                />
                <StepperControl
                  label="Pares libres en átomo central"
                  value={respuesta.moleculaConstruida.paresLibresCentral}
                  min={0}
                  max={4}
                  disabled={disabled}
                  onChange={(val) =>
                    onChangeRespuesta({
                      ...respuesta,
                      moleculaConstruida: {
                        ...respuesta.moleculaConstruida,
                        paresLibresCentral: val,
                      },
                    })
                  }
                />
                <StepperControl
                  label="Pares libres totales en periféricos"
                  value={respuesta.moleculaConstruida.paresLibresPerifericos}
                  min={0}
                  max={12}
                  disabled={disabled}
                  onChange={(val) =>
                    onChangeRespuesta({
                      ...respuesta,
                      moleculaConstruida: {
                        ...respuesta.moleculaConstruida,
                        paresLibresPerifericos: val,
                      },
                    })
                  }
                />
                <StepperControl
                  label="Carga neta de la especie"
                  value={respuesta.moleculaConstruida.cargaNeta}
                  min={-3}
                  max={3}
                  disabled={disabled}
                  formatValue={(val) => (val > 0 ? `+${val}` : String(val))}
                  onChange={(val) =>
                    onChangeRespuesta({
                      ...respuesta,
                      moleculaConstruida: {
                        ...respuesta.moleculaConstruida,
                        cargaNeta: val,
                      },
                    })
                  }
                />
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="molecular-explanation" className="block text-xs font-medium text-slate-300">
              Análisis de octeto, valencia y comportamiento del enlace
            </label>
            <textarea
              id="molecular-explanation"
              rows={3}
              disabled={disabled}
              value={intentoUsuario}
              onChange={(e) => onChangeIntentoUsuario(e.target.value)}
              placeholder="Explicá cómo se completa el octeto (o dueto), por qué elegiste ese enlace y qué propiedad física/química resulta..."
              className="w-full rounded-lg bg-[#060a10] border border-[#1d2b3a] px-4 py-3 text-sm leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-teal-500 focus:outline-none focus:ring-1 focus:ring-teal-500 disabled:opacity-75"
            />
          </div>
        </div>
      )}

      {ejercicio.tipo === 'armado_formula' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {ejercicio.bloquesFormula.map((bloque) => {
              const currentVal = respuesta.camposFormula[bloque.id] ?? '';
              return (
                <div
                  key={bloque.id}
                  className="rounded-lg bg-[#060a10] border border-[#1b2938] p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={`formula-block-${bloque.id}`}
                      className="text-xs font-semibold text-slate-200"
                    >
                      {bloque.etiqueta}
                    </label>
                    {bloque.unidadSugerida && (
                      <span className="font-mono text-xs text-slate-400">
                        [{bloque.unidadSugerida}]
                      </span>
                    )}
                  </div>

                  {bloque.fichasDisponibles.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {bloque.fichasDisponibles.map((chip) => {
                        const isPicked = currentVal === chip;
                        return (
                          <button
                            key={chip}
                            type="button"
                            disabled={disabled}
                            onClick={() =>
                              onChangeRespuesta({
                                ...respuesta,
                                camposFormula: {
                                  ...respuesta.camposFormula,
                                  [bloque.id]: isPicked ? '' : chip,
                                },
                              })
                            }
                            className={`px-2.5 py-1 rounded font-mono text-xs transition-colors border ${
                              isPicked
                                ? 'bg-teal-500 border-teal-400 text-slate-950 font-semibold'
                                : 'bg-[#0d141d] border-[#1d2b3a] text-slate-300 hover:border-teal-500/45 hover:text-slate-100'
                            }`}
                          >
                            {chip}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <input
                    id={`formula-block-${bloque.id}`}
                    type="text"
                    disabled={disabled}
                    value={currentVal}
                    onChange={(e) =>
                      onChangeRespuesta({
                        ...respuesta,
                        camposFormula: {
                          ...respuesta.camposFormula,
                          [bloque.id]: e.target.value,
                        },
                      })
                    }
                    placeholder={
                      bloque.fichasDisponibles.length > 0
                        ? 'Elegí una ficha o escribí el valor exacto...'
                        : 'Escribí el coeficiente, expresión o valor con unidad...'
                    }
                    className="w-full rounded bg-[#0c141f] border border-[#1d2b3a] px-3 py-2 font-mono text-sm text-teal-200 placeholder:text-slate-500 focus:border-teal-500 focus:outline-none"
                  />
                </div>
              );
            })}
          </div>

          <div className="rounded-lg bg-[#05090e] border border-[#172433] px-4 py-3 lab-ruler-ticks flex items-center gap-3 overflow-x-auto">
            <FlaskConical className="h-4 w-4 text-teal-400 shrink-0" />
            <p className="font-mono text-xs text-slate-300 whitespace-nowrap">
              {ejercicio.bloquesFormula
                .map((b) => `${b.etiqueta}: ${(respuesta.camposFormula[b.id] ?? '').trim() || '___'}`)
                .join('   ·   ')}
            </p>
          </div>

          <div className="space-y-2">
            <label htmlFor="formula-steps" className="block text-xs font-medium text-slate-300">
              Desarrollo paso a paso, despeje y análisis de unidades
            </label>
            <textarea
              id="formula-steps"
              rows={5}
              disabled={disabled}
              value={intentoUsuario}
              onChange={(e) => onChangeIntentoUsuario(e.target.value)}
              placeholder="Mostrá cómo identificaste los datos, descartaste distractores y despejaste cada valor con sus unidades..."
              className="w-full rounded-lg bg-[#060a10] border border-[#1d2b3a] px-4 py-3 font-mono text-sm leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-teal-500 focus:outline-none focus:ring-1 focus:ring-teal-500 disabled:opacity-75"
            />
          </div>
        </div>
      )}

      {ejercicio.tipo === 'desarrollo_libre' && (
        <div className="space-y-4">
          {ejercicio.aspectosDesarrollo.map((aspecto, idx) => (
            <div key={aspecto} className="space-y-1.5">
              <label
                htmlFor={`dev-sec-${idx}`}
                className="flex items-center gap-2 text-xs font-semibold text-slate-200"
              >
                <span className="font-mono text-teal-400">0{idx + 1}</span>
                <span>{aspecto}</span>
              </label>
              <textarea
                id={`dev-sec-${idx}`}
                rows={3}
                disabled={disabled}
                value={respuesta.seccionesDesarrollo[String(idx)] ?? ''}
                onChange={(e) =>
                  onChangeRespuesta({
                    ...respuesta,
                    seccionesDesarrollo: {
                      ...respuesta.seccionesDesarrollo,
                      [String(idx)]: e.target.value,
                    },
                  })
                }
                placeholder="Desarrollá este apartado con rigor técnico y unidades..."
                className="w-full rounded-lg bg-[#060a10] border border-[#1d2b3a] px-4 py-3 text-sm leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-teal-500 focus:outline-none focus:ring-1 focus:ring-teal-500 disabled:opacity-75"
              />
            </div>
          ))}

          <div className="space-y-1.5 pt-1">
            <label htmlFor="dev-extra" className="block text-xs font-medium text-slate-400">
              Cálculos auxiliares o conclusión final integrada
            </label>
            <textarea
              id="dev-extra"
              rows={2}
              disabled={disabled}
              value={intentoUsuario}
              onChange={(e) => onChangeIntentoUsuario(e.target.value)}
              placeholder="Podés sumar ecuaciones, valores numéricos finales o aclaraciones..."
              className="w-full rounded-lg bg-[#060a10] border border-[#1d2b3a] px-4 py-2.5 font-mono text-sm leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-teal-500 focus:outline-none focus:ring-1 focus:ring-teal-500 disabled:opacity-75"
            />
          </div>
        </div>
      )}
    </div>
  );
}
