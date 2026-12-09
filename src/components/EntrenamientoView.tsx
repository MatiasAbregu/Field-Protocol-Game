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
  Lightbulb,
  Loader2,
  RotateCcw,
  Search,
  Sigma,
  Sparkles,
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
import {
  evaluateMissionAttempt,
  fetchMissionStarterHint,
  generateBasicTrainingExercise,
  generateMissionChapter,
} from '../services/api.ts';
import { createDefaultRespuestaInteractiva, getExerciseXpReward } from '../utils/storage.ts';
import { InteractiveExerciseBoard, buildInteractiveSummary } from './InteractiveExerciseBoard.tsx';
import { DisciplineMotif, PlateCorners, extractSpecimenSymbol } from './SpecimenPlate.tsx';

interface EntrenamientoViewProps {
  bitacora: FichaBitacora[];
  historialCapitulos: HistorialCapitulo[];
  resumenHistoria: string;
  entrenamientosCompletados: number;
  ejerciciosPorDisciplina: Record<RamaCientifica, number>;
  activeTraining: ActiveTrainingSession | null;
  onTrainingChange: (session: ActiveTrainingSession | null) => void;
  onTrainingCompleted: (rama: RamaCientifica, grantsRewards: boolean) => void;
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

interface BasicFundamentalTopic {
  id: string;
  titulo: string;
  descripcion: string;
  tipBase: string;
}

const BASIC_FUNDAMENTALS_CATALOG: Record<RamaCientifica, BasicFundamentalTopic[]> = {
  Matemáticas: [
    {
      id: 'potencias',
      titulo: 'Potencias y propiedades de exponentes',
      descripcion: 'Multiplicación y división de igual base, exponente cero, negativos y fraccionarios.',
      tipBase: 'Al multiplicar igual base sumás exponentes; un exponente negativo invierte la base.',
    },
    {
      id: 'raices',
      titulo: 'Raíces y simplificación de radicales',
      descripcion: 'Raíces cuadradas y cúbicas, factores primos y equivalencia con potencias fraccionarias.',
      tipBase: 'Reescribí la raíz como exponente fraccionario (ⁿ√a = a^(1/n)) para operar con fluidez.',
    },
    {
      id: 'logaritmos',
      titulo: 'Logaritmos y escalas exponenciales',
      descripcion: 'Definición de logaritmo, propiedades de producto/cociente/potencia y despeje.',
      tipBase: 'Preguntate siempre: ¿a qué exponente elevo la base para obtener el argumento?',
    },
    {
      id: 'proporciones',
      titulo: 'Proporciones, porcentajes y regla de tres',
      descripcion: 'Proporcionalidad directa e inversa, rendimientos porcentuales y mezclas.',
      tipBase: 'Comprobá primero si al aumentar una magnitud la otra sube (directa) o baja (inversa).',
    },
    {
      id: 'despejes',
      titulo: 'Despeje de variables en ecuaciones',
      descripcion: 'Aislamiento ordenado de incógnitas en fórmulas lineales, racionales y cuadráticas.',
      tipBase: 'Desarmá operaciones de afuera hacia adentro cuidando los signos al pasar de miembro.',
    },
  ],
  Física: [
    {
      id: 'conversiones',
      titulo: 'Conversión de unidades del Sistema Internacional',
      descripcion: 'Pasaje entre prefijos SI, volúmenes (L, mL, m³), presión y rapidez (km/h ↔ m/s).',
      tipBase: 'Multiplicá por factores equivalentes a 1 (ej. 1000 m / 1 km) para tachar la unidad vieja.',
    },
    {
      id: 'analisis_unidades',
      titulo: 'Cálculo y análisis dimensional de unidades',
      descripcion: 'Descomposición de N, J, W y Pa en kg, m y s, y chequeo de coherencia física.',
      tipBase: 'Solo podés sumar términos con la misma dimensión; expresá todo en kg, m y s para verificar.',
    },
    {
      id: 'notacion_cientifica',
      titulo: 'Notación científica y cifras significativas',
      descripcion: 'Manejo de órdenes de magnitud grandes o microscópicos y operaciones en base 10.',
      tipBase: 'Correr la coma a la izquierda suma al exponente de 10; correrla a la derecha lo resta.',
    },
    {
      id: 'vectores_trigo',
      titulo: 'Trigonometría básica y componentes vectoriales',
      descripcion: 'Descomposición en ejes X/Y con seno, coseno y magnitud mediante Pitágoras.',
      tipBase: 'El cateto pegado al ángulo usa coseno y el opuesto usa seno; verificá el signo del cuadrante.',
    },
    {
      id: 'mru_elemental',
      titulo: 'Cinemática elemental (MRU)',
      descripcion: 'Cálculo ágil de distancia, velocidad media y tiempo en unidades consistentes.',
      tipBase: 'Unificá primero tiempo y longitud antes de sustituir en d = v · t.',
    },
  ],
  Química: [
    {
      id: 'masa_molar',
      titulo: 'Fórmulas químicas y masa molar',
      descripcion: 'Conteo de átomos en fórmulas con paréntesis y suma de masas atómicas (g/mol).',
      tipBase: 'Multiplicá el subíndice de cada elemento por la masa atómica y sumá todo paso a paso.',
    },
    {
      id: 'moles_avogadro',
      titulo: 'Moles, masa y número de partículas',
      descripcion: 'Conversiones entre gramos, moles (n = m/M) y moléculas usando la constante de Avogadro.',
      tipBase: 'El mol es el puente obligado entre la masa de balanza (g) y el conteo de moléculas.',
    },
    {
      id: 'diluciones',
      titulo: 'Concentración molar y diluciones',
      descripcion: 'Cálculo de molaridad (mol/L), % m/v y ecuación de dilución C₁·V₁ = C₂·V₂.',
      tipBase: 'Al agregar solvente los moles de soluto se conservan: igualá C₁·V₁ y C₂·V₂ en igual unidad.',
    },
    {
      id: 'balanceo',
      titulo: 'Balanceo elemental de ecuaciones',
      descripcion: 'Conservación de masa ajustando coeficientes estequiométricos sin tocar subíndices.',
      tipBase: 'Ajustá primero metales y no metales distintos de H y O; dejá oxígeno e hidrógeno para el final.',
    },
    {
      id: 'ph_basico',
      titulo: 'Escala básica de pH y acidez',
      descripcion: 'Relación entre [H⁺], pH, pOH y carácter ácido, neutro o básico a 25 °C.',
      tipBase: 'Recordá pH + pOH = 14 y que cada punto menos de pH multiplica por 10 la acidez.',
    },
  ],
  Biología: [
    {
      id: 'escalas_celulares',
      titulo: 'Escalas microscópicas (mm, µm y nm)',
      descripcion: 'Conversión de tamaños celulares, bacterianos y virales e interpretación de aumentos.',
      tipBase: 'Cada salto de mm → µm → nm multiplica por 1000 (10³).',
    },
    {
      id: 'organelas',
      titulo: 'Organelas celulares y funciones',
      descripcion: 'Identificación de mitocondrias, cloroplastos, ribosomas, Golgi, lisosomas y membrana.',
      tipBase: 'Conectá cada estructura con su flujo de materia o energía dentro de la célula.',
    },
    {
      id: 'osmosis_basica',
      titulo: 'Ósmosis y medios de tonicidad',
      descripcion: 'Comportamiento de células animales y vegetales en soluciones hipo, iso e hipertónicas.',
      tipBase: 'El agua fluye hacia el compartimento con mayor concentración de solutos no permeables.',
    },
    {
      id: 'metabolismo_base',
      titulo: 'Fotosíntesis y respiración celular básica',
      descripcion: 'Balance conceptual de glucosa, O₂, CO₂, agua y rendimiento energético en ATP.',
      tipBase: 'La fotosíntesis almacena energía en enlaces de glucosa; la respiración la libera en ATP.',
    },
    {
      id: 'genetica_dogma',
      titulo: 'Complementariedad ADN/ARN y cruces simples',
      descripcion: 'Emparejamiento de bases nitrogenadas (A-T/U, G-C) y cuadros de Punnett sencillos.',
      tipBase: 'Al pasar de ADN a ARNm cambiá siempre T por U frente a cada adenina (A).',
    },
  ],
};

export function EntrenamientoView({
  bitacora,
  historialCapitulos,
  resumenHistoria,
  entrenamientosCompletados,
  ejerciciosPorDisciplina,
  activeTraining,
  onTrainingChange,
  onTrainingCompleted,
  onGoToMission,
}: EntrenamientoViewProps) {
  const [sourceMode, setSourceMode] = useState<TrainingSourceKind>('basicos');
  const [basicBranch, setBasicBranch] = useState<RamaCientifica>('Matemáticas');
  const [activeBasicTopic, setActiveBasicTopic] = useState<{
    rama: RamaCientifica;
    topic: BasicFundamentalTopic;
  } | null>(null);
  const [basicHistoryTitles, setBasicHistoryTitles] = useState<Record<string, string[]>>({});
  const [basicAttemptCount, setBasicAttemptCount] = useState<Record<string, number>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [branchFilter, setBranchFilter] = useState<'Todas' | RamaCientifica>('Todas');
  const [generatingKey, setGeneratingKey] = useState<string | null>(null);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [bookPage, setBookPage] = useState<0 | 1>(1);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmExit, setConfirmExit] = useState(false);
  const [expandedFichaIds, setExpandedFichaIds] = useState<Record<string, boolean>>({});
  const [showStarterHelp, setShowStarterHelp] = useState(false);
  const [isLoadingHint, setIsLoadingHint] = useState(false);
  const [lastEarnedXp, setLastEarnedXp] = useState<{ amount: number; rama: RamaCientifica } | null>(null);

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
      setShowStarterHelp(false);
      setLastEarnedXp(null);
      setActiveBasicTopic(null);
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
      setShowStarterHelp(false);
      setLastEarnedXp(null);
      setActiveBasicTopic(null);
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

  const handleStartBasicTopic = async (
    targetRama: RamaCientifica,
    topic: BasicFundamentalTopic,
  ) => {
    const key = `${targetRama}:${topic.id}`;
    const prevTitles = basicHistoryTitles[key] ?? [];
    const nextAttempt = (basicAttemptCount[key] ?? 0) + 1;

    setErrorMessage(null);
    setGeneratingKey(`basic-${key}`);
    try {
      const mission = await generateBasicTrainingExercise({
        rama: targetRama,
        subtemaTitulo: topic.titulo,
        subtemaDescripcion: topic.descripcion,
        intentoNumero: nextAttempt,
        titulosPrevios: prevTitles,
      });

      setBasicAttemptCount((prev) => ({ ...prev, [key]: nextAttempt }));
      setBasicHistoryTitles((prev) => ({
        ...prev,
        [key]: [...(prev[key] ?? []), `${mission.tituloMision}: ${mission.escenarioProblema.slice(0, 90)}`].slice(-15),
      }));
      setActiveBasicTopic({ rama: targetRama, topic });
      setBookPage(1);
      setConfirmExit(false);
      setShowStarterHelp(false);
      setLastEarnedXp(null);
      onTrainingChange({
        sourceKind: 'basicos',
        sourceLabel: `${topic.titulo} · #${nextAttempt}`,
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
        err instanceof Error ? err.message : 'No se pudo generar el ejercicio de fundamento básico.',
      );
    } finally {
      setGeneratingKey(null);
    }
  };

  const handleToggleStarterHelp = async () => {
    if (!activeTraining) return;
    if (showStarterHelp) {
      setShowStarterHelp(false);
      return;
    }
    if (activeTraining.mission.miniAyudaInicial) {
      setShowStarterHelp(true);
      return;
    }
    setIsLoadingHint(true);
    setErrorMessage(null);
    try {
      const hint = await fetchMissionStarterHint({
        rama: activeTraining.mission.rama,
        tema: activeTraining.mission.tema,
        escenarioProblema: activeTraining.mission.escenarioProblema,
      });
      onTrainingChange({
        ...activeTraining,
        mission: {
          ...activeTraining.mission,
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
        const branchRama = activeTraining.mission.rama;
        const grantsRewards = activeTraining.sourceKind !== 'capitulo';
        if (grantsRewards) {
          const earned = getExerciseXpReward(ejerciciosPorDisciplina[branchRama] ?? 0);
          setLastEarnedXp({ amount: earned, rama: branchRama });
        } else {
          setLastEarnedXp(null);
        }
        onTrainingCompleted(branchRama, grantsRewards);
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
            <span>Sin recompensas en bitácora · Suma rango y XP exponencial por disciplina</span>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-50">
            Campo de entrenamiento
          </h2>
          <p className="text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed">
            Practicá fundamentos básicos ilimitados con consejos prácticos en cada disciplina, entrená alrededor de una ficha de bitácora o generá ejercicios distintos de capítulos previos.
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
              aria-selected={sourceMode === 'basicos'}
              onClick={() => {
                setSourceMode('basicos');
                setErrorMessage(null);
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                sourceMode === 'basicos'
                  ? 'bg-teal-500 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-slate-100 hover:bg-[#141f2c]'
              }`}
            >
              <Sparkles className="h-4 w-4 shrink-0" />
              <span>Fundamentos básicos</span>
            </button>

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

        {sourceMode === 'basicos' ? (
          <div className="space-y-5">
            <div className="lab-plate rounded-lg p-5 space-y-4">
              <PlateCorners />
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <h3 className="font-display text-base font-semibold text-slate-100">
                    Práctica continua de fundamentos por disciplina
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-400">
                    Cada intento genera un ejercicio distinto con consejos prácticos. Completarlo suma XP exponencial en esa disciplina (próximo ejercicio en {basicBranch}:{' '}
                    <span className="font-mono text-teal-300">
                      +{getExerciseXpReward(ejerciciosPorDisciplina[basicBranch] ?? 0)} XP
                    </span>
                    ).
                  </p>
                </div>

                <div className="inline-flex flex-wrap gap-1 p-1 bg-[#070b10] border border-[#1d2b3a] rounded-lg shrink-0">
                  {(['Matemáticas', 'Física', 'Química', 'Biología'] as RamaCientifica[]).map(
                    (branch) => {
                      const Icon = BRANCH_ICON[branch];
                      const selected = basicBranch === branch;
                      return (
                        <button
                          key={branch}
                          type="button"
                          onClick={() => setBasicBranch(branch)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                            selected
                              ? 'bg-[#15202e] text-teal-300'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5 shrink-0" />
                          <span>{branch}</span>
                        </button>
                      );
                    },
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {BASIC_FUNDAMENTALS_CATALOG[basicBranch].map((topic, idx) => {
                const key = `${basicBranch}:${topic.id}`;
                const isBusy = generatingKey === `basic-${key}`;
                const practicedCount = basicAttemptCount[key] ?? 0;
                const Icon = BRANCH_ICON[basicBranch];

                return (
                  <article
                    key={key}
                    className="lab-plate lab-plate-interactive rounded-lg overflow-hidden flex flex-col justify-between"
                  >
                    <div
                      aria-hidden="true"
                      className={`h-[2px] w-full bg-gradient-to-r ${BRANCH_ACCENT_GRADIENT[basicBranch]}`}
                    />
                    <PlateCorners />

                    <div className="p-5 space-y-3">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className={`inline-flex items-center gap-1.5 font-medium ${BRANCH_TEXT_CLASS[basicBranch]}`}>
                          <Icon className="h-3.5 w-3.5 shrink-0" />
                          <span>{basicBranch} · Fundamento {String(idx + 1).padStart(2, '0')}</span>
                        </span>
                        {practicedCount > 0 && (
                          <span className="font-mono tabular-nums text-slate-400">
                            {practicedCount} resuelto{practicedCount === 1 ? '' : 's'} hoy
                          </span>
                        )}
                      </div>

                      <h4 className="font-display text-base font-semibold text-slate-50 leading-snug">
                        {topic.titulo}
                      </h4>

                      <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                        {topic.descripcion}
                      </p>

                      <div className="pt-2 border-t border-[#172433] flex items-start gap-2 text-xs text-slate-300 leading-relaxed">
                        <Lightbulb className="h-3.5 w-3.5 text-amber-400 shrink-0 mt-0.5" />
                        <span>{topic.tipBase}</span>
                      </div>
                    </div>

                    <div className="px-5 py-3 bg-[#070c12] border-t border-[#172433] flex items-center justify-between gap-3">
                      <span className="font-mono text-xs tabular-nums text-slate-400">
                        +{getExerciseXpReward(ejerciciosPorDisciplina[basicBranch] ?? 0)} XP
                      </span>
                      <button
                        type="button"
                        disabled={generatingKey !== null}
                        onClick={() => handleStartBasicTopic(basicBranch, topic)}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-teal-500 hover:bg-teal-400 disabled:bg-[#15202e] disabled:text-slate-400 text-slate-950 transition-colors whitespace-nowrap"
                      >
                        {isBusy ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            <span>Generando ejercicio...</span>
                          </>
                        ) : (
                          <>
                            <Target className="h-3.5 w-3.5" />
                            <span>Practicar fundamento</span>
                          </>
                        )}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        ) : sourceMode === 'ficha' ? (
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
            <div className="px-6 py-4 bg-[#070c12] border-b border-[#172433] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-teal-400 shrink-0" />
                <h3 className="font-display text-base font-semibold text-slate-100">
                  Capítulos previos disponibles para nuevos ejercicios
                </h3>
              </div>
              <span className="text-xs text-slate-400">
                Práctica libre sin recompensas
              </span>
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
            <span>
              {sourceKind === 'ficha'
                ? 'Desde ficha'
                : sourceKind === 'basicos'
                  ? 'Fundamento básico'
                  : 'Tema de capítulo previo'}
            </span>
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
                  setShowStarterHelp(false);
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
                  setShowStarterHelp(false);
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
              onClick={handleToggleStarterHelp}
              disabled={isLoadingHint}
              aria-expanded={showStarterHelp}
              title="Mini ayuda sutil para comenzar"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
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
                {mission.consejoPractico && (
                  <div className="rounded-md bg-[#060a10] border border-amber-700/40 px-4 py-3 flex items-start gap-2.5 text-xs sm:text-sm text-amber-100/95 leading-relaxed">
                    <Lightbulb className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold text-amber-300">Consejo práctico: </span>
                      <span>{mission.consejoPractico}</span>
                    </div>
                  </div>
                )}
                <p className="text-sm sm:text-base leading-relaxed text-slate-100 whitespace-pre-line max-w-3xl">
                  {mission.escenarioProblema}
                </p>
                <p className="pt-4 border-t border-[#172433] text-xs text-slate-400">
                  {sourceKind === 'capitulo'
                    ? 'Rejugar un capítulo previo es práctica libre sin recompensas (no suma fichas, progreso de rango ni XP).'
                    : `Esta práctica otorga XP exponencial en ${mission.rama} y +1 progreso de rango, sin fichas en bitácora.`}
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
              <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-teal-300">
                {sourceKind === 'capitulo' ? (
                  <span className="text-slate-400">Práctica libre sin recompensas</span>
                ) : (
                  <>
                    {lastEarnedXp && (
                      <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                        <Sparkles className="h-3.5 w-3.5 shrink-0" />
                        <span>+{lastEarnedXp.amount} XP en {lastEarnedXp.rama}</span>
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1.5 text-slate-300">
                      <Award className="h-4 w-4 text-teal-400 shrink-0" />
                      <span>+1 progreso de rango</span>
                    </span>
                  </>
                )}
              </div>
            </div>

            <p className="text-sm leading-relaxed text-slate-100 whitespace-pre-line">
              {lastFeedback.narrativaResultado}
            </p>

            <div className="pt-2 flex flex-wrap items-center justify-end gap-3">
              {sourceKind === 'basicos' && activeBasicTopic && (
                <button
                  type="button"
                  disabled={generatingKey !== null}
                  onClick={() => handleStartBasicTopic(activeBasicTopic.rama, activeBasicTopic.topic)}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-teal-500 hover:bg-teal-400 disabled:bg-[#15202e] disabled:text-slate-400 text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap"
                >
                  {generatingKey ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Preparando ejercicio distinto...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      <span>Siguiente ejercicio distinto</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  onTrainingChange(null);
                  setShowStarterHelp(false);
                  setErrorMessage(null);
                }}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap"
              >
                <span>Practicar otro tema</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
