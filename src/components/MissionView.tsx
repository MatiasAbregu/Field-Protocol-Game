import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Atom,
  Beaker,
  BookOpen,
  BookOpenCheck,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Dna,
  FlaskConical,
  HelpCircle,
  Loader2,
  Microscope,
  RotateCcw,
  Sigma,
  Sparkles,
  TestTube2,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type {
  ActiveMissionSession,
  FichaBitacora,
  HistorialCapitulo,
  RamaCientifica,
} from '../types.ts';
import {
  type DynamicLabScene,
  evaluateMissionAttempt,
  fetchDynamicLabScenes,
  fetchMissionStarterHint,
  generateMissionChapter,
} from '../services/api.ts';
import { createDefaultRespuestaInteractiva } from '../utils/storage.ts';
import { InteractiveExerciseBoard, buildInteractiveSummary } from './InteractiveExerciseBoard.tsx';
import {
  DisciplineMotif,
  LAB_SCENES,
  PlateCorners,
  extractSpecimenSymbol,
  getSceneIndexForChapter,
} from './SpecimenPlate.tsx';

interface MissionViewProps {
  capituloActual: number;
  resumenHistoria: string;
  ultimoCapituloResumen: string;
  ultimoCapituloInfo: HistorialCapitulo | null;
  activeSession: ActiveMissionSession | null;
  lastChapterXpEarned?: { amount: number; rama: RamaCientifica } | null;
  onSessionChange: (session: ActiveMissionSession | null) => void;
  onChapterCompleted: (params: {
    tema: string;
    rama: RamaCientifica;
    nuevoResumenHistoria: string;
    resumenUltimoCapitulo: string;
    nuevasFichas: FichaBitacora[];
  }) => void;
  onUpdateActiveChapterBranch: (capitulo: number, nextRama: RamaCientifica) => void;
  onOpenBitacora: () => void;
}

const BRANCH_OPTIONS: {
  id: RamaCientifica;
  icon: React.ComponentType<{ className?: string }>;
  activeClass: string;
}[] = [
  {
    id: 'Química',
    icon: FlaskConical,
    activeClass: 'bg-emerald-500 text-slate-950 font-semibold',
  },
  {
    id: 'Física',
    icon: Atom,
    activeClass: 'bg-sky-500 text-slate-950 font-semibold',
  },
  {
    id: 'Biología',
    icon: Dna,
    activeClass: 'bg-amber-500 text-slate-950 font-semibold',
  },
  {
    id: 'Matemáticas',
    icon: Sigma,
    activeClass: 'bg-violet-500 text-slate-950 font-semibold',
  },
];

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

export function MissionView({
  capituloActual,
  resumenHistoria,
  ultimoCapituloResumen,
  ultimoCapituloInfo,
  activeSession,
  lastChapterXpEarned,
  onSessionChange,
  onChapterCompleted,
  onUpdateActiveChapterBranch,
  onOpenBitacora,
}: MissionViewProps) {
  const [rama, setRama] = useState<RamaCientifica>('Química');
  const [tema, setTema] = useState('');
  const [bookPage, setBookPage] = useState<0 | 1>(0);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmResetMission, setConfirmResetMission] = useState(false);
  const [expandedRewardIds, setExpandedRewardIds] = useState<Record<string, boolean>>({});
  const [externalScenes, setExternalScenes] = useState<DynamicLabScene[]>([]);
  const [failedSceneUrls, setFailedSceneUrls] = useState<Record<string, boolean>>({});
  const [sceneOffset, setSceneOffset] = useState(0);
  const [showStarterHelp, setShowStarterHelp] = useState(false);
  const [isLoadingHint, setIsLoadingHint] = useState(false);

  const summaryRama = ultimoCapituloInfo?.rama ?? rama;
  const defaultLocalIndex = getSceneIndexForChapter(
    summaryRama,
    ultimoCapituloInfo?.capitulo ?? capituloActual,
  );

  useEffect(() => {
    if (activeSession) return;
    let active = true;
    setSceneOffset(0);
    fetchDynamicLabScenes(summaryRama).then((scenes) => {
      if (active) {
        setExternalScenes(scenes);
      }
    });
    return () => {
      active = false;
    };
  }, [activeSession, summaryRama, ultimoCapituloInfo?.capitulo, capituloActual]);

  const orderedLocalScenes = [
    LAB_SCENES[defaultLocalIndex],
    ...LAB_SCENES.filter((_, idx) => idx !== defaultLocalIndex),
  ].filter(Boolean);

  const availableScenes = [
    ...externalScenes.filter((s) => !failedSceneUrls[s.src]),
    ...orderedLocalScenes.filter((s) => !failedSceneUrls[s.src]),
  ];

  useEffect(() => {
    if (activeSession || availableScenes.length <= 1) return;
    const intervalId = window.setInterval(() => {
      setSceneOffset((prev) => prev + 1);
    }, 14000);
    return () => window.clearInterval(intervalId);
  }, [activeSession, availableScenes.length]);

  const currentScene =
    availableScenes.length > 0
      ? availableScenes[sceneOffset % availableScenes.length]
      : null;

  const handleGenerateChapter = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);

    if (tema.trim().length < 3) {
      setErrorMessage('Ingresá el título del tema (mínimo 3 caracteres).');
      return;
    }

    setIsGenerating(true);
    try {
      const mission = await generateMissionChapter({
        rama,
        tema: tema.trim(),
        capituloActual,
        resumenHistoria,
      });

      setBookPage(0);
      setShowStarterHelp(false);
      onSessionChange({
        mission,
        intentoUsuario: '',
        respuestaInteractiva: createDefaultRespuestaInteractiva(
          mission.ejercicioInteractivo.atomosPaleta,
        ),
        lastFeedback: null,
        completedChapter: false,
      });
      setConfirmResetMission(false);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Ocurrió un error al generar el capítulo.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleExecuteSolution = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!activeSession || activeSession.completedChapter) return;
    setErrorMessage(null);

    const { resumenInteractivo, combinedJustification, validationError } = buildInteractiveSummary(
      activeSession.mission.ejercicioInteractivo,
      activeSession.respuestaInteractiva,
      activeSession.intentoUsuario,
    );

    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    setIsEvaluating(true);
    try {
      const feedback = await evaluateMissionAttempt({
        rama: activeSession.mission.rama,
        tema: activeSession.mission.tema,
        capituloActual: activeSession.mission.capitulo,
        resumenHistoria,
        tituloMision: activeSession.mission.tituloMision,
        escenarioProblema: activeSession.mission.escenarioProblema,
        solucionReferencia: activeSession.mission.solucionReferencia,
        tipoEjercicio: activeSession.mission.ejercicioInteractivo.tipo,
        resumenInteractivo,
        intentoUsuario: combinedJustification,
      });

      onSessionChange({
        ...activeSession,
        lastFeedback: feedback,
        completedChapter: feedback.esCorrecto,
      });

      if (feedback.esCorrecto) {
        onChapterCompleted({
          tema: activeSession.mission.tema,
          rama: activeSession.mission.rama,
          nuevoResumenHistoria: feedback.nuevoResumenHistoria || resumenHistoria,
          resumenUltimoCapitulo:
            feedback.resumenUltimoCapitulo || feedback.narrativaResultado || resumenHistoria,
          nuevasFichas: feedback.nuevasFichas,
        });
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Ocurrió un error al evaluar tu solución.');
    } finally {
      setIsEvaluating(false);
    }
  };

  const handleAdvanceChapter = () => {
    onSessionChange(null);
    setTema('');
    setBookPage(0);
    setShowStarterHelp(false);
    setErrorMessage(null);
  };

  const handleAbortActiveMission = () => {
    onSessionChange(null);
    setBookPage(0);
    setShowStarterHelp(false);
    setConfirmResetMission(false);
    setErrorMessage(null);
  };

  const handleToggleStarterHelp = async () => {
    if (!activeSession) return;
    if (showStarterHelp) {
      setShowStarterHelp(false);
      return;
    }

    if (activeSession.mission.miniAyudaInicial) {
      setShowStarterHelp(true);
      return;
    }

    setIsLoadingHint(true);
    setErrorMessage(null);
    try {
      const hint = await fetchMissionStarterHint({
        rama: activeSession.mission.rama,
        tema: activeSession.mission.tema,
        escenarioProblema: activeSession.mission.escenarioProblema,
      });
      onSessionChange({
        ...activeSession,
        mission: {
          ...activeSession.mission,
          miniAyudaInicial: hint,
        },
      });
      setShowStarterHelp(true);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'No se pudo cargar la mini ayuda inicial.',
      );
    } finally {
      setIsLoadingHint(false);
    }
  };

  if (!activeSession) {
    return (
      <div className="max-w-5xl mx-auto space-y-8">
        <header className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 font-mono tabular-nums">
            <Beaker className="h-3.5 w-3.5 text-teal-400" />
            <span>Capítulo {String(capituloActual).padStart(2, '0')}</span>
            <span aria-hidden="true">·</span>
            <span>Mesada de investigación</span>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-50 text-balance">
            Preparar unidad de investigación
          </h2>
          <p className="text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed">
            Elegí la disciplina y escribí el título del tema que querés entrenar. El motor científico armará la guía teórica y el problema de campo con rigor universitario.
          </p>
        </header>

        <section
          aria-label="Resumen del último capítulo"
          className="lab-plate rounded-lg overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch"
        >
          <PlateCorners />
          <div className="md:col-span-5 relative min-h-[210px] bg-[#060a10] border-b md:border-b-0 md:border-r border-[#172433] overflow-hidden">
            {currentScene ? (
              <AnimatePresence mode="wait">
                <motion.img
                  key={currentScene.src}
                  src={currentScene.src}
                  alt={currentScene.alt}
                  referrerPolicy="no-referrer"
                  initial={{ opacity: 0.35 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0.35 }}
                  transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                  onError={() =>
                    setFailedSceneUrls((prev) => ({
                      ...prev,
                      [currentScene.src]: true,
                    }))
                  }
                  className="w-full h-full object-cover"
                />
              </AnimatePresence>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-[#060a10] text-slate-400">
                <FlaskConical className="h-8 w-8 text-teal-400 mb-2" />
                <span className="text-xs font-medium">Estación Sierras de Córdoba</span>
              </div>
            )}
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-3.5 py-2.5">
              <p className="text-xs text-slate-200 truncate">
                {currentScene?.caption ?? 'Estación Sierras de Córdoba'}
              </p>
            </div>
          </div>

          <div className="relative md:col-span-7 p-6 sm:p-7 flex flex-col justify-center space-y-3 overflow-hidden">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-4 -bottom-4 text-teal-400 opacity-[0.07]"
            >
              <DisciplineMotif rama={ultimoCapituloInfo?.rama ?? rama} className="w-28 h-28" />
            </div>
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-medium text-teal-400">
                <Microscope className="h-4 w-4 shrink-0" />
                <span>Resumen del último capítulo</span>
              </div>
              {ultimoCapituloInfo ? (
                <span className="text-xs font-mono tabular-nums text-slate-400">
                  Cap. {String(ultimoCapituloInfo.capitulo).padStart(2, '0')} · {ultimoCapituloInfo.rama} · {ultimoCapituloInfo.tema}
                </span>
              ) : (
                <span className="text-xs text-slate-400">Estación Sierras de Córdoba</span>
              )}
            </div>
            <p className="relative z-10 text-sm sm:text-base text-slate-200 leading-relaxed">
              {ultimoCapituloResumen}
            </p>
          </div>
        </section>

        <form
          onSubmit={handleGenerateChapter}
          className="lab-plate rounded-lg overflow-hidden p-6 sm:p-8 space-y-6"
        >
          <div
            aria-hidden="true"
            className={`absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r ${BRANCH_ACCENT_GRADIENT[rama]}`}
          />
          <PlateCorners />

          <div className="space-y-2.5">
            <label className="block text-sm font-medium text-slate-200">
              Disciplina científica
            </label>
            <div className="inline-flex flex-wrap gap-1.5 p-1 bg-[#060a10] border border-[#1d2b3a] rounded-lg">
              {BRANCH_OPTIONS.map((option) => {
                const Icon = option.icon;
                const selected = rama === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setRama(option.id)}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                      selected
                        ? option.activeClass
                        : 'text-slate-300 hover:text-slate-100 hover:bg-[#141f2c]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{option.id}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="tema-input" className="block text-sm font-medium text-slate-200">
              Título del tema
            </label>
            <input
              id="tema-input"
              type="text"
              value={tema}
              onChange={(e) => setTema(e.target.value)}
              placeholder="Ej: Estequiometría, Cinemática MRUV, Ósmosis celular o Derivadas aplicadas"
              className="w-full rounded-lg bg-[#060a10] border border-[#1d2b3a] px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-teal-500 focus:outline-none focus:ring-1 focus:ring-teal-500"
              disabled={isGenerating}
            />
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

          <div className="flex items-center justify-end pt-2">
            <button
              type="submit"
              disabled={isGenerating}
              className="inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-lg bg-teal-500 hover:bg-teal-400 disabled:bg-[#15202e] disabled:text-slate-400 text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Consultando fuentes y generando capítulo...</span>
                </>
              ) : (
                <>
                  <FlaskConical className="h-4 w-4" />
                  <span>Generar capítulo</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    );
  }

  const { mission, intentoUsuario, lastFeedback, completedChapter } = activeSession;

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <header className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums text-slate-400">
            <span>Capítulo {String(mission.capitulo).padStart(2, '0')}</span>
            <span aria-hidden="true">·</span>
            <span className={BRANCH_TEXT_CLASS[mission.rama]}>{mission.rama}</span>
            <span aria-hidden="true">·</span>
            <span className="text-slate-300 font-sans">{mission.tema}</span>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-50 text-balance">
            {mission.tituloMision}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="flex items-center gap-1.5">
            <label htmlFor="active-chapter-branch" className="text-xs text-slate-400 whitespace-nowrap">
              Categoría:
            </label>
            <select
              id="active-chapter-branch"
              value={mission.rama}
              onChange={(e) => {
                const nextRama = e.target.value as RamaCientifica;
                onSessionChange({
                  ...activeSession,
                  mission: {
                    ...activeSession.mission,
                    rama: nextRama,
                  },
                });
                if (completedChapter) {
                  onUpdateActiveChapterBranch(mission.capitulo, nextRama);
                }
              }}
              className="rounded-lg bg-[#0d141d] border border-[#1d2b3a] px-2.5 py-2 text-xs font-medium text-slate-200 focus:border-teal-500 focus:outline-none"
            >
              <option value="Química">Química</option>
              <option value="Física">Física</option>
              <option value="Biología">Biología</option>
              <option value="Matemáticas">Matemáticas</option>
            </select>
          </div>

          {!completedChapter && (
            !confirmResetMission ? (
              <button
                type="button"
                onClick={() => setConfirmResetMission(true)}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#0d141d] hover:bg-[#141f2c] text-slate-300 border border-[#1d2b3a] transition-colors whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Cambiar tema</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleAbortActiveMission}
                  className="px-3 py-2 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white transition-colors whitespace-nowrap"
                >
                  Confirmar
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmResetMission(false)}
                  className="px-3 py-2 rounded-lg text-xs font-medium bg-[#15202e] hover:bg-[#1e2d40] text-slate-200 transition-colors whitespace-nowrap"
                >
                  Cancelar
                </button>
              </div>
            )
          )}
        </div>
      </header>

      <section
        aria-label="Cuaderno de laboratorio"
        className="lab-plate rounded-lg overflow-hidden"
      >
        <div
          aria-hidden="true"
          className={`h-[2px] w-full bg-gradient-to-r ${BRANCH_ACCENT_GRADIENT[mission.rama]}`}
        />

        <div className="bg-[#070c12] border-b border-[#172433] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Páginas del capítulo"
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
              <span>1. Guía del tema</span>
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
              <span>2. Escenario del problema</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleStarterHelp}
              disabled={isLoadingHint}
              aria-expanded={showStarterHelp}
              title="Mini ayuda sutil para comenzar"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                showStarterHelp
                  ? 'bg-teal-500/15 border-teal-500/50 text-teal-200'
                  : 'bg-[#0d141d] border-[#1d2b3a] text-slate-200 hover:bg-[#141f2c] hover:text-teal-300'
              }`}
            >
              {isLoadingHint ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-400" />
              ) : (
                <HelpCircle className="h-3.5 w-3.5 text-teal-400 shrink-0" />
              )}
              <span className="font-mono font-bold">?</span>
              <span className="hidden sm:inline">Mini ayuda</span>
            </button>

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

        <AnimatePresence initial={false}>
          {showStarterHelp && mission.miniAyudaInicial && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="overflow-hidden border-b border-teal-800/40 bg-[#09131d]"
            >
              <div className="px-6 py-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-teal-300">
                    <HelpCircle className="h-4 w-4 shrink-0" />
                    <span>Mini ayuda para comenzar (orientación sutil)</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowStarterHelp(false)}
                    className="text-xs text-slate-400 hover:text-slate-200 transition-colors"
                  >
                    Ocultar
                  </button>
                </div>

                {mission.miniAyudaInicial.preguntasDisparadoras.length > 0 && (
                  <ul className="space-y-1.5">
                    {mission.miniAyudaInicial.preguntasDisparadoras.map((pregunta, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-200 leading-relaxed">
                        <span className="font-mono text-xs text-teal-400 mt-0.5 shrink-0">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span>{pregunta}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {mission.miniAyudaInicial.consejoSutil && (
                  <p className="pt-2.5 border-t border-[#172433] text-xs sm:text-sm text-slate-300 leading-relaxed">
                    <span className="font-medium text-teal-300">Consejo sutil: </span>
                    {mission.miniAyudaInicial.consejoSutil}
                  </p>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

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
                key="book-page-guide"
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
                key="book-page-scenario"
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -12 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="relative z-10 space-y-4"
              >
                <div className="flex items-center gap-2">
                  <TestTube2 className="h-4 w-4 text-teal-400 shrink-0" />
                  <h3 className="font-display text-lg font-semibold text-teal-300">
                    Escenario del problema
                  </h3>
                </div>
                <p className="text-sm sm:text-base leading-relaxed text-slate-100 whitespace-pre-line max-w-3xl">
                  {mission.escenarioProblema}
                </p>
                <p className="pt-4 border-t border-[#172433] text-xs text-slate-400">
                  Usá la pizarra de resolución debajo para plantear tus ecuaciones, unidades y resultado final.
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="bg-[#070c12] border-t border-[#172433] px-4 sm:px-6 py-3 lab-ruler-ticks flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <button
              type="button"
              onClick={() => setBookPage(0)}
              className={`px-2 py-1 rounded transition-colors ${
                bookPage === 0 ? 'text-teal-300 font-medium' : 'hover:text-slate-200'
              }`}
            >
              Folio 1 · Guía
            </button>
            <span aria-hidden="true">/</span>
            <button
              type="button"
              onClick={() => setBookPage(1)}
              className={`px-2 py-1 rounded transition-colors ${
                bookPage === 1 ? 'text-teal-300 font-medium' : 'hover:text-slate-200'
              }`}
            >
              Folio 2 · Escenario
            </button>
          </div>

          <button
            type="button"
            onClick={() => setBookPage(bookPage === 0 ? 1 : 0)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-400 hover:text-teal-300 transition-colors whitespace-nowrap"
          >
            {bookPage === 0 ? (
              <>
                <span>Ir al escenario del problema</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </>
            ) : (
              <>
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Volver a la guía del tema</span>
              </>
            )}
          </button>
        </div>
      </section>

      <section className="lab-plate rounded-lg p-6 sm:p-8 space-y-5 overflow-hidden">
        <PlateCorners />
        <form onSubmit={handleExecuteSolution} className="space-y-5">
          <InteractiveExerciseBoard
            ejercicio={mission.ejercicioInteractivo}
            respuesta={activeSession.respuestaInteractiva}
            intentoUsuario={intentoUsuario}
            disabled={isEvaluating || completedChapter}
            onChangeRespuesta={(nextRespuesta) =>
              onSessionChange({
                ...activeSession,
                respuestaInteractiva: nextRespuesta,
              })
            }
            onChangeIntentoUsuario={(nextIntento) =>
              onSessionChange({
                ...activeSession,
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

          {!completedChapter && (
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isEvaluating}
                className="inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-lg bg-teal-500 hover:bg-teal-400 disabled:bg-[#15202e] disabled:text-slate-400 text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400"
              >
                {isEvaluating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Evaluando ensayo...</span>
                  </>
                ) : (
                  <>
                    <Beaker className="h-4 w-4" />
                    <span>Ejecutar solución</span>
                  </>
                )}
              </button>
            </div>
          )}
        </form>

        {lastFeedback && !lastFeedback.esCorrecto && (
          <div
            role="status"
            className="pt-5 border-t border-amber-700/45 space-y-4"
          >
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
          <div
            role="status"
            className="pt-5 border-t border-emerald-700/45 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 text-emerald-300 font-semibold text-sm">
                <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
                <span>Intervención exitosa: capítulo superado</span>
              </div>
              {lastChapterXpEarned && (
                <span className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums text-teal-300">
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    +{lastChapterXpEarned.amount} XP en {lastChapterXpEarned.rama} (×1.5 capítulo)
                  </span>
                </span>
              )}
            </div>

            <p className="text-sm leading-relaxed text-slate-100 whitespace-pre-line">
              {lastFeedback.narrativaResultado}
            </p>

            {lastFeedback.nuevasFichas.length > 0 && (
              <div className="pt-4 border-t border-emerald-800/35 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                    <BookOpenCheck className="h-4 w-4 shrink-0" />
                    <span>
                      Nuevos descubrimientos registrados en bitácora ({lastFeedback.nuevasFichas.length})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenBitacora}
                    className="text-xs font-medium text-teal-400 hover:text-teal-300 underline-offset-4 hover:underline whitespace-nowrap"
                  >
                    Ver bitácora
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-start">
                  {lastFeedback.nuevasFichas.map((ficha) => {
                    const symbol = extractSpecimenSymbol(ficha.expresion, ficha.nombre, ficha.tipo);
                    const isExpanded = Boolean(expandedRewardIds[ficha.id]);
                    return (
                      <div
                        key={ficha.id}
                        className="relative rounded-md bg-[#060a10] border border-[#1b2938] overflow-hidden p-4 space-y-2.5"
                      >
                        <div
                          aria-hidden="true"
                          className={`absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r ${BRANCH_ACCENT_GRADIENT[ficha.rama]}`}
                        />
                        <div className="flex items-center gap-3">
                          <span className="w-9 h-9 rounded bg-teal-950/50 border border-teal-500/30 flex items-center justify-center font-mono text-xs font-semibold text-teal-200 shrink-0">
                            {symbol}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs text-slate-400">{ficha.tipo}</p>
                            <p className="text-sm font-semibold text-slate-100 break-words">
                              {ficha.nombre}
                            </p>
                          </div>
                        </div>
                        <p className="font-mono text-xs text-teal-300 break-words pt-2 border-t border-[#15212f]">
                          {ficha.expresion}
                        </p>

                        {isExpanded && (
                          <div className="pt-2 border-t border-[#15212f] space-y-2 text-xs leading-relaxed">
                            <p className="text-slate-200">{ficha.explicacion}</p>
                            {ficha.usoCotidiano && (
                              <div className="pt-2 border-t border-[#15212f]/70 space-y-0.5">
                                <p className={`font-medium ${BRANCH_TEXT_CLASS[ficha.rama]}`}>
                                  Aplicación cotidiana
                                </p>
                                <p className="text-slate-300">{ficha.usoCotidiano}</p>
                              </div>
                            )}
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() =>
                            setExpandedRewardIds((prev) => ({
                              ...prev,
                              [ficha.id]: !prev[ficha.id],
                            }))
                          }
                          aria-expanded={isExpanded}
                          className="inline-flex items-center gap-1 text-xs font-medium text-teal-400 hover:text-teal-300 transition-colors pt-1"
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
                    );
                  })}
                </div>
              </div>
            )}

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={handleAdvanceChapter}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
              >
                <span>Siguiente capítulo</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

