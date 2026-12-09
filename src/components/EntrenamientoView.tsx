import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Atom,
  Award,
  Beaker,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Dna,
  FlaskConical,
  HelpCircle,
  History,
  Loader2,
  RotateCcw,
  Search,
  Sigma,
  Target,
  TestTube2,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type {
  ActiveTrainingSession,
  FichaBitacora,
  HistorialCapitulo,
  RamaCientifica,
  TrainingSourceKind,
} from '../types.ts';
import { evaluateMissionAttempt, generateMissionChapter } from '../services/api.ts';
import { createDefaultRespuestaInteractiva } from '../utils/storage.ts';
import { InteractiveExerciseBoard, buildInteractiveSummary } from './InteractiveExerciseBoard.tsx';
import { DisciplineMotif, PlateCorners, extractSpecimenSymbol } from './SpecimenPlate.tsx';

interface EntrenamientoViewProps {
  bitacora: FichaBitacora[];
  historialCapitulos: HistorialCapitulo[];
  resumenHistoria: string;
  entrenamientosCompletados: number;
  activeTraining: ActiveTrainingSession | null;
  onTrainingChange: (session: ActiveTrainingSession | null) => void;
  onTrainingCompleted: () => void;
  onGoToMission: () => void;
}

const BRANCH_TEXT_CLASS: Record<RamaCientifica, string> = {
  Química: 'text-emerald-400',
  Física: 'text-sky-400',
  Biología: 'text-amber-400',
  Matemáticas: 'text-violet-400',
};

const BRANCH_ACCENT_GRADIENT: Record<RamaCientifica, string> = {
  Química: 'from-transparent via-emerald-400/60 to-transparent',
  Física: 'from-transparent via-sky-400/60 to-transparent',
  Biología: 'from-transparent via-amber-400/60 to-transparent',
  Matemáticas: 'from-transparent via-violet-400/60 to-transparent',
};

const BRANCH_ICON: Record<RamaCientifica, React.ComponentType<{ className?: string }>> = {
  Química: FlaskConical,
  Física: Atom,
  Biología: Dna,
  Matemáticas: Sigma,
};

export function EntrenamientoView({
  bitacora,
  historialCapitulos,
  resumenHistoria,
  entrenamientosCompletados,
  activeTraining,
  onTrainingChange,
  onTrainingCompleted,
  onGoToMission,
}: EntrenamientoViewProps) {
  const [sourceMode, setSourceMode] = useState<TrainingSourceKind>('ficha');
  const [searchQuery, setSearchQuery] = useState('');
  const [branchFilter, setBranchFilter] = useState<'Todas' | RamaCientifica>('Todas');
  const [generatingKey, setGeneratingKey] = useState<string | null>(null);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [bookPage, setBookPage] = useState<0 | 1>(1);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmExit, setConfirmExit] = useState(false);
  const [expandedFichaIds, setExpandedFichaIds] = useState<Record<string, boolean>>({});

  const filteredFichas = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bitacora.filter((f) => {
      if (branchFilter !== 'Todas' && f.rama !== branchFilter) return false;
      if (!q) return true;
      return (
        f.nombre.toLowerCase().includes(q) ||
        f.expresion.toLowerCase().includes(q) ||
        f.explicacion.toLowerCase().includes(q)
      );
    });
  }, [bitacora, searchQuery, branchFilter]);

  const reversedHistory = useMemo(
    () => [...historialCapitulos].reverse(),
    [historialCapitulos],
  );

  const handleStartFromFicha = async (ficha: FichaBitacora) => {
    setErrorMessage(null);
    setGeneratingKey(`ficha-${ficha.id}`);
    try {
      const mission = await generateMissionChapter({
        rama: ficha.rama,
        tema: `${ficha.nombre} (${ficha.expresion})`,
        capituloActual: Math.max(1, ficha.capitulo),
        resumenHistoria,
        mode: 'entrenamiento_ficha',
        contextoEntrenamiento: {
          fichaNombre: ficha.nombre,
          fichaExpresion: ficha.expresion,
          fichaExplicacion: ficha.explicacion,
        },
      });
      setBookPage(1);
      setConfirmExit(false);
      onTrainingChange({
        sourceKind: 'ficha',
        sourceLabel: ficha.nombre,
        mission,
        intentoUsuario: '',
        respuestaInteractiva: createDefaultRespuestaInteractiva(
          mission.ejercicioInteractivo.atomosPaleta,
        ),
        lastFeedback: null,
        completedTraining: false,
      });
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'No se pudo generar la práctica para esta ficha.',
      );
    } finally {
      setGeneratingKey(null);
    }
  };

  const handleStartFromChapter = async (cap: HistorialCapitulo, idx: number) => {
    setErrorMessage(null);
    setGeneratingKey(`cap-${cap.capitulo}-${idx}`);
    try {
      const mission = await generateMissionChapter({
        rama: cap.rama,
        tema: cap.tema,
        capituloActual: Math.max(1, cap.capitulo),
        resumenHistoria,
        mode: 'entrenamiento_capitulo',
        contextoEntrenamiento: {
          capituloPrevio: cap.capitulo,
          temaPrevio: cap.tema,
        },
      });
      setBookPage(1);
      setConfirmExit(false);
      onTrainingChange({
        sourceKind: 'capitulo',
        sourceLabel: `Cap. ${String(cap.capitulo).padStart(2, '0')} · ${cap.tema}`,
        mission,
        intentoUsuario: '',
        respuestaInteractiva: createDefaultRespuestaInteractiva(
          mission.ejercicioInteractivo.atomosPaleta,
        ),
        lastFeedback: null,
        completedTraining: false,
      });
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'No se pudo generar un nuevo ejercicio para ese capítulo.',
      );
    } finally {
      setGeneratingKey(null);
    }
  };

  const handleExecuteTraining = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!activeTraining || activeTraining.completedTraining) return;
    setErrorMessage(null);

    const { resumenInteractivo, combinedJustification, validationError } = buildInteractiveSummary(
      activeTraining.mission.ejercicioInteractivo,
      activeTraining.respuestaInteractiva,
      activeTraining.intentoUsuario,
    );

    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    setIsEvaluating(true);
    try {
      const feedback = await evaluateMissionAttempt({
        rama: activeTraining.mission.rama,
        tema: activeTraining.mission.tema,
        capituloActual: activeTraining.mission.capitulo,
        resumenHistoria,
        tituloMision: activeTraining.mission.tituloMision,
        escenarioProblema: activeTraining.mission.escenarioProblema,
        solucionReferencia: activeTraining.mission.solucionReferencia,
        tipoEjercicio: activeTraining.mission.ejercicioInteractivo.tipo,
        resumenInteractivo,
        intentoUsuario: combinedJustification,
        esEntrenamiento: true,
      });

      onTrainingChange({
        ...activeTraining,
        lastFeedback: feedback,
        completedTraining: feedback.esCorrecto,
      });

      if (feedback.esCorrecto) {
        onTrainingCompleted();
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Ocurrió un error al evaluar el entrenamiento.',
      );
    } finally {
      setIsEvaluating(false);
    }
  };

  if (!activeTraining) {
    return (
      <div className="max-w-6xl mx-auto space-y-6">
        <header className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums text-slate-400">
            <Target className="h-3.5 w-3.5 text-teal-400" />
            <span>Prácticas aprobadas: {entrenamientosCompletados}</span>
            <span aria-hidden="true">·</span>
            <span>Sin recompensas en bitácora · Suma +1 progreso de rango</span>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-50">
            Campo de entrenamiento
          </h2>
          <p className="text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed">
            Elegí una ficha desbloqueada de tu bitácora o retomá un tema de un capítulo previo con ejercicios inéditos para consolidar tu dominio y subir de rango.
          </p>
        </header>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div
            role="tablist"
            aria-label="Origen del entrenamiento"
            className="inline-flex flex-wrap gap-1.5 p-1 bg-[#070c12] border border-[#1d2b3a] rounded-lg"
          >
            <button
              type="button"
              role="tab"
              aria-selected={sourceMode === 'ficha'}
              onClick={() => {
                setSourceMode('ficha');
                setErrorMessage(null);
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                sourceMode === 'ficha'
                  ? 'bg-teal-500 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-slate-100 hover:bg-[#141f2c]'
              }`}
            >
              <Atom className="h-4 w-4 shrink-0" />
              <span>Practicar ficha de bitácora ({bitacora.length})</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={sourceMode === 'capitulo'}
              onClick={() => {
                setSourceMode('capitulo');
                setErrorMessage(null);
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                sourceMode === 'capitulo'
                  ? 'bg-teal-500 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-slate-100 hover:bg-[#141f2c]'
              }`}
            >
              <History className="h-4 w-4 shrink-0" />
              <span>Nuevo ejercicio de capítulo previo ({historialCapitulos.length})</span>
            </button>
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-lg bg-rose-950/35 border border-rose-800/60 px-4 py-3 text-sm text-rose-200"
          >
            <AlertTriangle className="h-5 w-5 text-rose-400 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        {sourceMode === 'ficha' ? (
          bitacora.length === 0 ? (
            <div className="lab-plate rounded-lg p-12 text-center space-y-4">
              <PlateCorners />
              <Compass className="h-8 w-8 text-teal-500/70 mx-auto" />
              <div className="space-y-1.5">
                <h3 className="font-display text-base font-semibold text-slate-200">
                  Todavía no tenés fichas en tu bitácora
                </h3>
                <p className="text-sm text-slate-400 max-w-md mx-auto">
                  Superá al menos un capítulo en Misión activa o añadí un apunte manual para poder entrenar alrededor de esa ficha.
                </p>
              </div>
              <button
                type="button"
                onClick={onGoToMission}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-semibold transition-colors"
              >
                <FlaskConical className="h-4 w-4" />
                <span>Ir a Misión activa</span>
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="lab-plate rounded-lg p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="relative flex-1">
                  <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filtrar fichas por nombre o fórmula..."
                    className="w-full rounded-lg bg-[#070b10] border border-[#1d2b3a] pl-10 pr-4 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-teal-500 focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1 p-1 bg-[#070b10] border border-[#1d2b3a] rounded-lg">
                  {(['Todas', 'Química', 'Física', 'Biología', 'Matemáticas'] as const).map(
                    (branch) => (
                      <button
                        key={branch}
                        type="button"
                        onClick={() => setBranchFilter(branch)}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                          branchFilter === branch
                            ? 'bg-[#15202e] text-teal-300'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {branch}
                      </button>
                    ),
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredFichas.map((ficha) => {
                  const Icon = BRANCH_ICON[ficha.rama];
                  const symbol = extractSpecimenSymbol(ficha.expresion, ficha.nombre, ficha.tipo);
                  const isBusy = generatingKey === `ficha-${ficha.id}`;
                  const isExpanded = Boolean(expandedFichaIds[ficha.id]);

                  return (
                    <article
                      key={ficha.id}
                      className="lab-plate lab-plate-interactive rounded-lg overflow-hidden flex flex-col justify-between"
                    >
                      <div
                        aria-hidden="true"
                        className={`h-[2px] w-full bg-gradient-to-r ${BRANCH_ACCENT_GRADIENT[ficha.rama]}`}
                      />
                      <PlateCorners />

                      <div className="p-5 space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            <span className="w-11 h-11 rounded-md bg-[#060a10] border border-[#1d2b3a] flex items-center justify-center font-mono text-xs font-semibold text-teal-300 shrink-0">
                              {symbol}
                            </span>
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                <span
                                  className={`inline-flex items-center gap-1 font-medium ${BRANCH_TEXT_CLASS[ficha.rama]}`}
                                >
                                  <Icon className="h-3.5 w-3.5" />
                                  <span>{ficha.rama}</span>
                                </span>
                                <span className="text-slate-600" aria-hidden="true">·</span>
                                <span className="text-slate-400">{ficha.tipo}</span>
                              </div>
                              <h3 className="font-display text-base font-semibold text-slate-50 leading-snug">
                                {ficha.nombre}
                              </h3>
                            </div>
                          </div>
                        </div>

                        <p className="font-mono text-xs text-teal-300 bg-[#060a10] border border-[#172433] rounded px-3 py-2 break-words">
                          {ficha.expresion}
                        </p>

                        <p
                          className={`text-xs sm:text-sm text-slate-300 leading-relaxed ${
                            isExpanded ? '' : 'line-clamp-2'
                          }`}
                        >
                          {ficha.explicacion}
                        </p>

                        {isExpanded && ficha.usoCotidiano && (
                          <div className="pt-3 border-t border-[#172433] space-y-1">
                            <p className={`text-xs font-medium ${BRANCH_TEXT_CLASS[ficha.rama]}`}>
                              Aplicación cotidiana
                            </p>
                            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                              {ficha.usoCotidiano}
                            </p>
                          </div>
                        )}
                      </div>

                      <div className="px-5 py-3 bg-[#070c12] border-t border-[#172433] flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-xs text-slate-400">
                            Cap. {String(ficha.capitulo).padStart(2, '0')}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedFichaIds((prev) => ({
                                ...prev,
                                [ficha.id]: !prev[ficha.id],
                              }))
                            }
                            aria-expanded={isExpanded}
                            className="inline-flex items-center gap-1 text-xs font-medium text-teal-400 hover:text-teal-300 transition-colors whitespace-nowrap"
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
                        <button
                          type="button"
                          disabled={generatingKey !== null}
                          onClick={() => handleStartFromFicha(ficha)}
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-teal-500 hover:bg-teal-400 disabled:bg-[#15202e] disabled:text-slate-400 text-slate-950 transition-colors whitespace-nowrap"
                        >
                          {isBusy ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              <span>Armando práctica...</span>
                            </>
                          ) : (
                            <>
                              <Target className="h-3.5 w-3.5" />
                              <span>Practicar esta ficha</span>
                            </>
                          )}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )
        ) : historialCapitulos.length === 0 ? (
          <div className="lab-plate rounded-lg p-12 text-center space-y-4">
            <PlateCorners />
            <History className="h-8 w-8 text-teal-500/70 mx-auto" />
            <div className="space-y-1.5">
              <h3 className="font-display text-base font-semibold text-slate-200">
                Aún no completaste ningún capítulo previo
              </h3>
              <p className="text-sm text-slate-400 max-w-md mx-auto">
                Cuando superes capítulos en Misión activa, aparecerán acá para generar nuevos ejercicios alternativos sobre esos mismos temas.
              </p>
            </div>
            <button
              type="button"
              onClick={onGoToMission}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 text-xs font-semibold transition-colors"
            >
              <FlaskConical className="h-4 w-4" />
              <span>Ir a Misión activa</span>
            </button>
          </div>
        ) : (
          <div className="lab-plate rounded-lg overflow-hidden">
            <PlateCorners />
            <div className="px-6 py-4 bg-[#070c12] border-b border-[#172433] flex items-center gap-2">
              <History className="h-4 w-4 text-teal-400 shrink-0" />
              <h3 className="font-display text-base font-semibold text-slate-100">
                Capítulos previos disponibles para nuevos ejercicios
              </h3>
            </div>

            <div className="divide-y divide-[#172433]">
              {reversedHistory.map((cap, idx) => {
                const Icon = BRANCH_ICON[cap.rama];
                const isBusy = generatingKey === `cap-${cap.capitulo}-${idx}`;

                return (
                  <div
                    key={`${cap.capitulo}-${cap.tema}-${idx}`}
                    className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#0d1722]/60 transition-colors"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono tabular-nums text-slate-400">
                          Cap. {String(cap.capitulo).padStart(2, '0')}
                        </span>
                        <span className="text-slate-600" aria-hidden="true">·</span>
                        <span
                          className={`inline-flex items-center gap-1 font-medium ${BRANCH_TEXT_CLASS[cap.rama]}`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          <span>{cap.rama}</span>
                        </span>
                        <span className="text-slate-600" aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-slate-500">{cap.fecha}</span>
                      </div>
                      <p className="text-sm sm:text-base font-medium text-slate-100 break-words">
                        {cap.tema}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={generatingKey !== null}
                      onClick={() => handleStartFromChapter(cap, idx)}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-teal-500 hover:bg-teal-400 disabled:bg-[#15202e] disabled:text-slate-400 text-slate-950 transition-colors whitespace-nowrap shrink-0"
                    >
                      {isBusy ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>Generando ejercicio...</span>
                        </>
                      ) : (
                        <>
                          <Target className="h-3.5 w-3.5" />
                          <span>Generar otro ejercicio</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  const { mission, intentoUsuario, lastFeedback, completedTraining, sourceLabel, sourceKind } =
    activeTraining;

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <header className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums text-slate-400">
            <span>Campo de entrenamiento</span>
            <span aria-hidden="true">·</span>
            <span>{sourceKind === 'ficha' ? 'Desde ficha' : 'Tema de capítulo previo'}</span>
            <span aria-hidden="true">·</span>
            <span className={BRANCH_TEXT_CLASS[mission.rama]}>{mission.rama}</span>
            <span aria-hidden="true">·</span>
            <span className="text-slate-300 font-sans">{sourceLabel}</span>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-50 text-balance">
            {mission.tituloMision}
          </h2>
        </div>

        <div className="shrink-0">
          {completedTraining || !confirmExit ? (
            <button
              type="button"
              onClick={() => {
                if (completedTraining) {
                  onTrainingChange(null);
                  setErrorMessage(null);
                } else {
                  setConfirmExit(true);
                }
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#0d141d] hover:bg-[#141f2c] text-slate-300 border border-[#1d2b3a] transition-colors whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{completedTraining ? 'Elegir otra práctica' : 'Salir de práctica'}</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onTrainingChange(null);
                  setConfirmExit(false);
                  setErrorMessage(null);
                }}
                className="px-3 py-2 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white transition-colors whitespace-nowrap"
              >
                Confirmar
              </button>
              <button
                type="button"
                onClick={() => setConfirmExit(false)}
                className="px-3 py-2 rounded-lg text-xs font-medium bg-[#15202e] hover:bg-[#1e2d40] text-slate-200 transition-colors whitespace-nowrap"
              >
                Cancelar
              </button>
            </div>
          )}
        </div>
      </header>

      <section aria-label="Cuaderno de entrenamiento" className="lab-plate rounded-lg overflow-hidden">
        <div
          aria-hidden="true"
          className={`h-[2px] w-full bg-gradient-to-r ${BRANCH_ACCENT_GRADIENT[mission.rama]}`}
        />

        <div className="bg-[#070c12] border-b border-[#172433] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Páginas de práctica"
            className="inline-flex items-center gap-1 p-1 bg-[#0d141d] border border-[#1d2b3a] rounded-lg"
          >
            <button
              type="button"
              role="tab"
              aria-selected={bookPage === 0}
              onClick={() => setBookPage(0)}
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                bookPage === 0
                  ? 'bg-teal-500 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-slate-100'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5 shrink-0" />
              <span>1. Repaso del concepto</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={bookPage === 1}
              onClick={() => setBookPage(1)}
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                bookPage === 1
                  ? 'bg-teal-500 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-slate-100'
              }`}
            >
              <TestTube2 className="h-3.5 w-3.5 shrink-0" />
              <span>2. Consigna de práctica</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setBookPage(0)}
              disabled={bookPage === 0}
              aria-label="Página anterior"
              className="p-2 rounded-lg border border-[#1d2b3a] bg-[#0d141d] text-slate-200 hover:bg-[#141f2c] disabled:opacity-40 disabled:pointer-events-none transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="font-mono text-xs tabular-nums text-slate-400 px-1 whitespace-nowrap">
              Folio {bookPage + 1} / 2
            </span>
            <button
              type="button"
              onClick={() => setBookPage(1)}
              disabled={bookPage === 1}
              aria-label="Página siguiente"
              className="p-2 rounded-lg border border-[#1d2b3a] bg-[#0d141d] text-slate-200 hover:bg-[#141f2c] disabled:opacity-40 disabled:pointer-events-none transition-colors"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="relative p-6 sm:p-8 overflow-hidden">
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute right-6 top-6 opacity-[0.06] ${BRANCH_TEXT_CLASS[mission.rama]}`}
          >
            <DisciplineMotif rama={mission.rama} className="w-36 h-36" />
          </div>

          <AnimatePresence mode="wait">
            {bookPage === 0 ? (
              <motion.div
                key="training-guide"
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 12 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="relative z-10 divide-y divide-[#172433] space-y-6"
              >
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-6">
                  <div className="sm:col-span-4 space-y-1">
                    <span className="font-mono text-xs tabular-nums text-teal-400/80">01</span>
                    <h3 className="font-display text-base font-semibold text-teal-300">
                      Tecnicismo
                    </h3>
                  </div>
                  <p className="sm:col-span-8 text-sm sm:text-[15px] leading-relaxed text-slate-200 whitespace-pre-line">
                    {mission.guiaBriefing.tecnicismo}
                  </p>
                </div>

                <div className="pt-6 grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-6">
                  <div className="sm:col-span-4 space-y-1">
                    <span className="font-mono text-xs tabular-nums text-emerald-400/80">02</span>
                    <h3 className="font-display text-base font-semibold text-emerald-300">
                      Naturalidad y cotidianidad
                    </h3>
                  </div>
                  <p className="sm:col-span-8 text-sm sm:text-[15px] leading-relaxed text-slate-200 whitespace-pre-line">
                    {mission.guiaBriefing.naturalidad}
                  </p>
                </div>

                <div className="pt-6 grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-6">
                  <div className="sm:col-span-4 space-y-1">
                    <span className="font-mono text-xs tabular-nums text-amber-400/80">03</span>
                    <h3 className="font-display text-base font-semibold text-amber-300">
                      Ejemplos de usos en la vida real
                    </h3>
                  </div>
                  <p className="sm:col-span-8 text-sm sm:text-[15px] leading-relaxed text-slate-200 whitespace-pre-line">
                    {mission.guiaBriefing.ejemplosVidaReal}
                  </p>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="training-scenario"
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -12 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="relative z-10 space-y-4"
              >
                <div className="flex items-center gap-2">
                  <TestTube2 className="h-4 w-4 text-teal-400 shrink-0" />
                  <h3 className="font-display text-lg font-semibold text-teal-300">
                    Situación práctica de entrenamiento
                  </h3>
                </div>
                <p className="text-sm sm:text-base leading-relaxed text-slate-100 whitespace-pre-line max-w-3xl">
                  {mission.escenarioProblema}
                </p>
                <p className="pt-4 border-t border-[#172433] text-xs text-slate-400">
                  Esta práctica otorga +1 progreso en el rango de investigador y no suma fichas a la bitácora.
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>

      <section className="lab-plate rounded-lg p-6 sm:p-8 space-y-5 overflow-hidden">
        <PlateCorners />
        <form onSubmit={handleExecuteTraining} className="space-y-5">
          <InteractiveExerciseBoard
            ejercicio={mission.ejercicioInteractivo}
            respuesta={activeTraining.respuestaInteractiva}
            intentoUsuario={intentoUsuario}
            disabled={isEvaluating || completedTraining}
            onChangeRespuesta={(nextRespuesta) =>
              onTrainingChange({
                ...activeTraining,
                respuestaInteractiva: nextRespuesta,
              })
            }
            onChangeIntentoUsuario={(nextIntento) =>
              onTrainingChange({
                ...activeTraining,
                intentoUsuario: nextIntento,
              })
            }
          />

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-lg bg-rose-950/35 border border-rose-800/60 px-4 py-3 text-sm text-rose-200"
            >
              <AlertTriangle className="h-5 w-5 text-rose-400 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {!completedTraining && (
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isEvaluating}
                className="inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-lg bg-teal-500 hover:bg-teal-400 disabled:bg-[#15202e] disabled:text-slate-400 text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap"
              >
                {isEvaluating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Evaluando práctica...</span>
                  </>
                ) : (
                  <>
                    <Beaker className="h-4 w-4" />
                    <span>Evaluar práctica</span>
                  </>
                )}
              </button>
            </div>
          )}
        </form>

        {lastFeedback && !lastFeedback.esCorrecto && (
          <div role="status" className="pt-5 border-t border-amber-700/45 space-y-4">
            <div className="flex items-center gap-2.5 text-amber-300 font-semibold text-sm">
              <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0" />
              <span>Desviación detectada: revisá tu razonamiento</span>
            </div>
            <p className="text-sm leading-relaxed text-slate-200 whitespace-pre-line">
              {lastFeedback.narrativaResultado}
            </p>
            {lastFeedback.pistaSocratica && (
              <div className="pt-4 border-t border-amber-800/35 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                  <HelpCircle className="h-4 w-4 shrink-0" />
                  <span>Guía socrática</span>
                </div>
                <p className="text-sm leading-relaxed text-amber-100/90">
                  {lastFeedback.pistaSocratica}
                </p>
              </div>
            )}
          </div>
        )}

        {lastFeedback && lastFeedback.esCorrecto && (
          <div role="status" className="pt-5 border-t border-emerald-700/45 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 text-emerald-300 font-semibold text-sm">
                <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
                <span>Práctica completada con éxito</span>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-300">
                <Award className="h-4 w-4 shrink-0" />
                <span>+1 progreso de rango (sin recompensas en bitácora)</span>
              </span>
            </div>

            <p className="text-sm leading-relaxed text-slate-100 whitespace-pre-line">
              {lastFeedback.narrativaResultado}
            </p>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  onTrainingChange(null);
                  setErrorMessage(null);
                }}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap"
              >
                <span>Practicar otro ejercicio</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
