import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Atom,
  Compass,
  Dna,
  FlaskConical,
  Loader2,
  Quote,
  RefreshCw,
  Sigma,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type {
  GameState,
  GeneratedMission,
  RamaCientifica,
  TutorDisciplineAdvice,
  TutorPlan,
  TutorQuote,
} from '../types.ts';
import {
  fetchDynamicScientistQuote,
  fetchTutorPlan,
  generateMissionChapter,
} from '../services/api.ts';
import { DisciplineMotif, PlateCorners } from './SpecimenPlate.tsx';

interface TutorViewProps {
  gameState: GameState;
  tutorPlan: TutorPlan | null;
  onTutorPlanChange: (plan: TutorPlan) => void;
  hasUnfinishedMission: boolean;
  unfinishedChapterNumber?: number;
  onStartSuggestedChapter: (mission: GeneratedMission) => void;
}

const CURATED_SCIENTIST_QUOTES: TutorQuote[] = [
  {
    texto:
      'Nada en la vida debe ser temido, solamente comprendido. Ahora es momento de comprender más, para temer menos.',
    autor: 'Marie Curie',
    disciplina: 'Física y Química',
  },
  {
    texto:
      'Mis métodos son métodos de trabajo y de pensamiento; por eso se han infiltrado de manera anónima en todas partes.',
    autor: 'Emmy Noether',
    disciplina: 'Matemáticas y Física teórica',
  },
  {
    texto:
      'La primera regla es que no debés engañarte a vos mismo, y sos la persona más fácil de engañar.',
    autor: 'Richard Feynman',
    disciplina: 'Física',
  },
  {
    texto:
      'La ciencia y la vida cotidiana no pueden ni deben separarse: la ciencia ofrece una explicación para la existencia diaria.',
    autor: 'Rosalind Franklin',
    disciplina: 'Química y Biología estructural',
  },
  {
    texto:
      'La ciencia es una herramienta de emancipación humana y progreso; no existen ciencias aplicadas sino aplicaciones de la ciencia.',
    autor: 'Bernardo Houssay',
    disciplina: 'Fisiología y Medicina',
  },
  {
    texto:
      'En las matemáticas, el arte de plantear la pregunta correcta suele valer tanto como resolverla.',
    autor: 'Georg Cantor',
    disciplina: 'Matemáticas',
  },
  {
    texto:
      'El azar solo favorece a la mente que se ha preparado con método y observación paciente.',
    autor: 'Louis Pasteur',
    disciplina: 'Química y Microbiología',
  },
  {
    texto:
      'Las matemáticas son el lenguaje con el que está escrito el libro de la naturaleza.',
    autor: 'Galileo Galilei',
    disciplina: 'Física y Astronomía',
  },
  {
    texto:
      'No es solo el conocimiento, sino el acto de aprender; no solo la posesión, sino el camino hasta llegar, lo que da la mayor satisfacción.',
    autor: 'Carl Friedrich Gauss',
    disciplina: 'Matemáticas',
  },
  {
    texto:
      'Lo que sabemos es una gota de agua; lo que ignoramos, un océano entero esperando ser medido.',
    autor: 'Isaac Newton',
    disciplina: 'Física y Matemáticas',
  },
  {
    texto:
      'La imaginación nos lleva a menudo a mundos que nunca existieron, pero sin ella no iríamos a ninguna parte.',
    autor: 'Carl Sagan',
    disciplina: 'Astronomía y Divulgación científica',
  },
  {
    texto:
      'Cada problema que resolví se convirtió en una regla que después me sirvió para resolver otros problemas.',
    autor: 'René Descartes',
    disciplina: 'Matemáticas y Filosofía natural',
  },
];

const BRANCH_META: Record<
  RamaCientifica,
  {
    icon: React.ComponentType<{ className?: string }>;
    textClass: string;
    gradientClass: string;
    buttonClass: string;
    focusLabel: string;
  }
> = {
  Química: {
    icon: FlaskConical,
    textClass: 'text-emerald-400',
    gradientClass: 'from-transparent via-emerald-400/60 to-transparent',
    buttonClass: 'bg-emerald-500 hover:bg-emerald-400 text-slate-950',
    focusLabel: 'Materia, estequiometría, enlaces y reacciones',
  },
  Física: {
    icon: Atom,
    textClass: 'text-sky-400',
    gradientClass: 'from-transparent via-sky-400/60 to-transparent',
    buttonClass: 'bg-sky-500 hover:bg-sky-400 text-slate-950',
    focusLabel: 'Fuerzas, energía, termodinámica y ondas',
  },
  Biología: {
    icon: Dna,
    textClass: 'text-amber-400',
    gradientClass: 'from-transparent via-amber-400/60 to-transparent',
    buttonClass: 'bg-amber-500 hover:bg-amber-400 text-slate-950',
    focusLabel: 'Célula, metabolismo, genética y fisiología',
  },
  Matemáticas: {
    icon: Sigma,
    textClass: 'text-violet-400',
    gradientClass: 'from-transparent via-violet-400/60 to-transparent',
    buttonClass: 'bg-violet-500 hover:bg-violet-400 text-slate-950',
    focusLabel: 'Álgebra, funciones, cálculo y modelado',
  },
};

const BRANCH_ORDER: RamaCientifica[] = ['Química', 'Física', 'Biología', 'Matemáticas'];

export function TutorView({
  gameState,
  tutorPlan,
  onTutorPlanChange,
  hasUnfinishedMission,
  unfinishedChapterNumber,
  onStartSuggestedChapter,
}: TutorViewProps) {
  const [isLoadingPlan, setIsLoadingPlan] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const [startingBranch, setStartingBranch] = useState<RamaCientifica | null>(null);
  const [confirmOverwriteBranch, setConfirmOverwriteBranch] = useState<RamaCientifica | null>(null);
  const [launchError, setLaunchError] = useState<string | null>(null);
  const [dynamicQuote, setDynamicQuote] = useState<TutorQuote | null>(null);
  const [quoteIndex, setQuoteIndex] = useState(0);
  const autoRequestedRef = useRef(false);
  const lastAuthorRef = useRef<string>('');

  const quotesPool = useMemo<TutorQuote[]>(() => {
    const base: TutorQuote[] = [];
    if (dynamicQuote) base.push(dynamicQuote);
    if (tutorPlan?.fraseMotivacional?.texto) base.push(tutorPlan.fraseMotivacional);
    for (const q of CURATED_SCIENTIST_QUOTES) {
      if (!base.some((b) => b.autor.toLowerCase() === q.autor.toLowerCase())) {
        base.push(q);
      }
    }
    return base;
  }, [dynamicQuote, tutorPlan]);

  const activeQuote = quotesPool[quoteIndex % quotesPool.length] ?? CURATED_SCIENTIST_QUOTES[0];

  useEffect(() => {
    let active = true;
    fetchDynamicScientistQuote().then((q) => {
      if (active && q) {
        lastAuthorRef.current = q.autor;
        setDynamicQuote(q);
        setQuoteIndex(0);
      }
    });

    const intervalId = window.setInterval(() => {
      fetchDynamicScientistQuote(lastAuthorRef.current).then((q) => {
        if (!active) return;
        if (q) {
          lastAuthorRef.current = q.autor;
          setDynamicQuote(q);
          setQuoteIndex(0);
        } else {
          setQuoteIndex((prev) => prev + 1);
        }
      });
    }, 22000);

    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, []);

  const handleLoadPlan = useCallback(async () => {
    setIsLoadingPlan(true);
    setPlanError(null);
    try {
      const nextPlan = await fetchTutorPlan(gameState);
      onTutorPlanChange(nextPlan);
      setQuoteIndex(0);
    } catch (err) {
      setPlanError(
        err instanceof Error ? err.message : 'No se pudo obtener la orientación del tutor.',
      );
    } finally {
      setIsLoadingPlan(false);
    }
  }, [gameState, onTutorPlanChange]);

  useEffect(() => {
    if (!tutorPlan && !autoRequestedRef.current) {
      autoRequestedRef.current = true;
      void handleLoadPlan();
    }
  }, [tutorPlan, handleLoadPlan]);

  const branchStats = useMemo(() => {
    const counts: Record<RamaCientifica, { capitulos: number; fichas: number }> = {
      Química: { capitulos: 0, fichas: 0 },
      Física: { capitulos: 0, fichas: 0 },
      Biología: { capitulos: 0, fichas: 0 },
      Matemáticas: { capitulos: 0, fichas: 0 },
    };
    for (const cap of gameState.historialCapitulos) {
      if (counts[cap.rama]) counts[cap.rama].capitulos += 1;
    }
    for (const ficha of gameState.bitacora) {
      if (counts[ficha.rama]) counts[ficha.rama].fichas += 1;
    }
    return counts;
  }, [gameState.historialCapitulos, gameState.bitacora]);

  const handleBeginChapter = async (advice: TutorDisciplineAdvice, forceOverwrite = false) => {
    if (startingBranch) return;
    setLaunchError(null);

    if (hasUnfinishedMission && !forceOverwrite) {
      setConfirmOverwriteBranch(advice.rama);
      return;
    }

    setConfirmOverwriteBranch(null);
    setStartingBranch(advice.rama);
    try {
      const mission = await generateMissionChapter({
        rama: advice.rama,
        tema: advice.temaSugerido,
        capituloActual: gameState.capituloActual,
        resumenHistoria: gameState.resumenHistoria,
        mode: 'campana',
      });
      onStartSuggestedChapter(mission);
    } catch (err) {
      setLaunchError(
        err instanceof Error
          ? err.message
          : 'No se pudo iniciar el capítulo sugerido por el tutor.',
      );
    } finally {
      setStartingBranch(null);
    }
  };

  const orderedOrientaciones = useMemo(() => {
    if (!tutorPlan?.orientaciones) return [];
    return BRANCH_ORDER.map((branch) =>
      tutorPlan.orientaciones.find((item) => item.rama === branch),
    ).filter((item): item is TutorDisciplineAdvice => Boolean(item));
  }, [tutorPlan]);

  const isPlanOutdated =
    tutorPlan !== null && tutorPlan.generadoEnCapitulo !== gameState.capituloActual;

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 font-mono tabular-nums">
            <Compass className="h-3.5 w-3.5 text-teal-400" />
            <span>Capítulo {String(gameState.capituloActual).padStart(2, '0')}</span>
            <span aria-hidden="true">·</span>
            <span>{gameState.rangoInvestigador}</span>
            <span aria-hidden="true">·</span>
            <span>Orientación académica</span>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-50 text-balance">
            Tutor científico y ruta de estudio
          </h2>
          <p className="text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed">
            Recibí consejos personalizados por disciplina, un tema concreto para seguir avanzando y fragmentos reales de quienes construyeron la ciencia.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleLoadPlan()}
          disabled={isLoadingPlan || startingBranch !== null}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-teal-500 hover:bg-teal-400 disabled:bg-[#15202e] disabled:text-slate-400 text-slate-950 font-semibold text-xs transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400"
        >
          {isLoadingPlan ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Analizando progreso...</span>
            </>
          ) : (
            <>
              <RefreshCw className="h-4 w-4" />
              <span>{tutorPlan ? 'Actualizar diagnóstico' : 'Consultar al tutor'}</span>
            </>
          )}
        </button>
      </header>

      <section
        aria-label="Cita científica y diagnóstico de progreso"
        className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch"
      >
        <article className="lg:col-span-7 lab-plate rounded-lg overflow-hidden p-6 sm:p-7 flex flex-col justify-between gap-5">
          <div
            aria-hidden="true"
            className="absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-teal-400/55 to-transparent"
          />
          <PlateCorners />

          <div className="space-y-4">
            <div className="flex items-center gap-2 text-xs font-medium text-teal-400">
              <Quote className="h-4 w-4 shrink-0" />
              <span>Pensamiento científico de referencia</span>
            </div>

            <AnimatePresence mode="wait">
              <motion.blockquote
                key={`${activeQuote.autor}-${activeQuote.texto.slice(0, 24)}`}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                className="text-base sm:text-lg leading-relaxed text-slate-100 font-medium"
              >
                “{activeQuote.texto}”
              </motion.blockquote>
            </AnimatePresence>
          </div>

          <footer className="pt-4 border-t border-[#172433] flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <span className="font-semibold text-slate-200">{activeQuote.autor}</span>
            <span>{activeQuote.disciplina}</span>
          </footer>
        </article>

        <article className="lg:col-span-5 lab-plate rounded-lg overflow-hidden p-6 sm:p-7 flex flex-col justify-between gap-5">
          <PlateCorners />
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-semibold text-slate-100">
                Diagnóstico del investigador
              </h3>
              {tutorPlan && (
                <span className="font-mono text-xs tabular-nums text-slate-400">
                  Cap. {String(tutorPlan.generadoEnCapitulo).padStart(2, '0')}
                </span>
              )}
            </div>

            {isLoadingPlan && !tutorPlan ? (
              <div className="py-4 flex items-center gap-2.5 text-sm text-slate-400">
                <Loader2 className="h-4 w-4 animate-spin text-teal-400 shrink-0" />
                <span>Revisando capítulos e historial de bitácora...</span>
              </div>
            ) : tutorPlan ? (
              <div className="space-y-2.5">
                <p className="text-sm text-slate-300 leading-relaxed">
                  {tutorPlan.diagnosticoGeneral}
                </p>
                {isPlanOutdated && (
                  <p className="text-xs text-amber-300/90">
                    Generado en el capítulo {tutorPlan.generadoEnCapitulo}. Podés actualizarlo para reflejar tus avances más recientes.
                  </p>
                )}
              </div>
            ) : (
              <p className="text-sm text-slate-400 leading-relaxed">
                Presioná “Consultar al tutor” para generar una recomendación personalizada según tus capítulos y fichas actuales.
              </p>
            )}
          </div>

          <div className="pt-4 border-t border-[#172433] grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
            {BRANCH_ORDER.map((branch) => {
              const meta = BRANCH_META[branch];
              const stats = branchStats[branch];
              return (
                <div key={branch} className="flex items-center justify-between gap-2">
                  <span className={`font-medium ${meta.textClass}`}>{branch}</span>
                  <span className="font-mono tabular-nums text-slate-400">
                    {stats.capitulos} cap · {stats.fichas} f
                  </span>
                </div>
              );
            })}
          </div>
        </article>
      </section>

      {planError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-rose-950/35 border border-rose-800/60 px-4 py-3 text-sm text-rose-200"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-rose-400 shrink-0 mt-0.5" />
            <span>{planError}</span>
          </div>
          <button
            type="button"
            onClick={() => void handleLoadPlan()}
            disabled={isLoadingPlan}
            className="px-3.5 py-1.5 rounded-md bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-xs font-semibold text-rose-100 transition-colors whitespace-nowrap"
          >
            Reintentar
          </button>
        </div>
      )}

      {launchError && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-lg bg-rose-950/35 border border-rose-800/60 px-4 py-3 text-sm text-rose-200"
        >
          <AlertTriangle className="h-5 w-5 text-rose-400 shrink-0 mt-0.5" />
          <span>{launchError}</span>
        </div>
      )}

      <section aria-label="Orientación por disciplina" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-display text-lg font-semibold text-slate-100">
            Rutas recomendadas por disciplina
          </h3>
          <span className="text-xs text-slate-400">
            Elegí un rubro para iniciar el capítulo {String(gameState.capituloActual).padStart(2, '0')} directamente con el título sugerido
          </span>
        </div>

        {isLoadingPlan && orderedOrientaciones.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {BRANCH_ORDER.map((branch) => {
              const meta = BRANCH_META[branch];
              const Icon = meta.icon;
              return (
                <div
                  key={branch}
                  className="lab-plate rounded-lg overflow-hidden p-6 space-y-4 min-h-[220px] flex flex-col justify-between"
                >
                  <div
                    aria-hidden="true"
                    className={`absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r ${meta.gradientClass}`}
                  />
                  <div className="flex items-center gap-2.5">
                    <Icon className={`h-4 w-4 ${meta.textClass}`} />
                    <span className="font-display font-semibold text-slate-100">{branch}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <Loader2 className="h-4 w-4 animate-spin text-teal-400" />
                    <span>Preparando recomendación y próximo tema...</span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : orderedOrientaciones.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {orderedOrientaciones.map((advice) => {
              const meta = BRANCH_META[advice.rama];
              const Icon = meta.icon;
              const stats = branchStats[advice.rama];
              const isStartingThis = startingBranch === advice.rama;
              const isConfirming = confirmOverwriteBranch === advice.rama;

              return (
                <article
                  key={advice.rama}
                  className="lab-plate rounded-lg overflow-hidden p-6 flex flex-col justify-between gap-5"
                >
                  <div
                    aria-hidden="true"
                    className={`absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r ${meta.gradientClass}`}
                  />
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute -right-4 -bottom-4 opacity-[0.06] ${meta.textClass}`}
                  >
                    <DisciplineMotif rama={advice.rama} className="w-28 h-28" />
                  </div>
                  <PlateCorners />

                  <div className="relative z-10 space-y-4">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <Icon className={`h-4 w-4 shrink-0 ${meta.textClass}`} />
                        <span className={`font-semibold ${meta.textClass}`}>{advice.rama}</span>
                      </div>
                      <span className="font-mono tabular-nums text-slate-400">
                        {stats.capitulos} cap · {stats.fichas} fichas
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <p className="text-xs text-slate-400">Tema asignado por el tutor</p>
                      <h4 className="font-display text-lg font-semibold text-slate-50 leading-snug">
                        {advice.temaSugerido}
                      </h4>
                    </div>

                    <div className="space-y-2.5 text-sm leading-relaxed">
                      <p className="text-slate-200">{advice.consejoRuta}</p>
                      <p className="text-xs text-slate-400 leading-relaxed pt-2 border-t border-[#172433]">
                        {advice.porQueAhora}
                      </p>
                    </div>
                  </div>

                  <div className="relative z-10 pt-3 border-t border-[#172433]">
                    {isConfirming ? (
                      <div className="space-y-2.5">
                        <p className="text-xs text-amber-200 leading-snug">
                          Tenés el capítulo {String(unfinishedChapterNumber ?? gameState.capituloActual).padStart(2, '0')} en curso en Misión activa. ¿Querés reemplazarlo por este tema?
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleBeginChapter(advice, true)}
                            disabled={startingBranch !== null}
                            className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${meta.buttonClass}`}
                          >
                            <span>Confirmar y comenzar</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmOverwriteBranch(null)}
                            className="px-3.5 py-2 rounded-lg text-xs font-medium bg-[#15202e] hover:bg-[#1e2d40] text-slate-200 transition-colors whitespace-nowrap"
                          >
                            Cancelar
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleBeginChapter(advice)}
                        disabled={startingBranch !== null || isLoadingPlan}
                        className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap disabled:bg-[#15202e] disabled:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 ${meta.buttonClass}`}
                      >
                        {isStartingThis ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            <span>Generando capítulo {String(gameState.capituloActual).padStart(2, '0')}...</span>
                          </>
                        ) : (
                          <>
                            <FlaskConical className="h-4 w-4 shrink-0" />
                            <span>Comenzar capítulo con este tema</span>
                            <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="lab-plate rounded-lg p-6 text-sm text-slate-400">
            Presioná “Consultar al tutor” arriba para obtener un tema y guía específica para Química, Física, Biología y Matemáticas.
          </div>
        )}
      </section>
    </div>
  );
}
