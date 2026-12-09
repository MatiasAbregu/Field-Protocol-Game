import { useEffect, useState } from 'react';
import { Menu } from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { BitacoraView } from './components/BitacoraView.tsx';
import { EntrenamientoView } from './components/EntrenamientoView.tsx';
import { HistorialView } from './components/HistorialView.tsx';
import { LabBackdrop } from './components/LabBackdrop.tsx';
import { MissionView } from './components/MissionView.tsx';
import { Sidebar } from './components/Sidebar.tsx';
import { TutorView } from './components/TutorView.tsx';
import type {
  ActiveMissionSession,
  ActiveTrainingSession,
  AppView,
  FichaBitacora,
  GameState,
  GeneratedMission,
  RamaCientifica,
  TipoBitacora,
  TutorPlan,
} from './types.ts';
import {
  createDefaultRespuestaInteractiva,
  createInitialGameState,
  exportGameStateToFile,
  getChapterXpReward,
  getExerciseXpReward,
  getRankProgress,
  getTodayIsoDate,
  loadActiveMissionSession,
  loadActiveTrainingSession,
  loadGameState,
  loadTutorPlan,
  saveActiveMissionSession,
  saveActiveTrainingSession,
  saveGameState,
  saveTutorPlan,
  validateAndNormalizeGameState,
} from './utils/storage.ts';

export default function App() {
  const [gameState, setGameState] = useState<GameState>(() => loadGameState());
  const [activeSession, setActiveSession] = useState<ActiveMissionSession | null>(() =>
    loadActiveMissionSession(),
  );
  const [activeTraining, setActiveTraining] = useState<ActiveTrainingSession | null>(() =>
    loadActiveTrainingSession(),
  );
  const [tutorPlan, setTutorPlan] = useState<TutorPlan | null>(() => loadTutorPlan());
  const [activeView, setActiveView] = useState<AppView>('mision');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [lastChapterXpEarned, setLastChapterXpEarned] = useState<{
    amount: number;
    rama: RamaCientifica;
  } | null>(null);
  const [importFeedback, setImportFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    saveGameState(gameState);
  }, [gameState]);

  useEffect(() => {
    saveActiveMissionSession(activeSession);
  }, [activeSession]);

  useEffect(() => {
    saveActiveTrainingSession(activeTraining);
  }, [activeTraining]);

  useEffect(() => {
    saveTutorPlan(tutorPlan);
  }, [tutorPlan]);

  const rankProgress = getRankProgress(
    gameState.historialCapitulos.length,
    gameState.entrenamientosCompletados,
  );

  const ultimoCapituloInfo =
    gameState.historialCapitulos.length > 0
      ? gameState.historialCapitulos[gameState.historialCapitulos.length - 1]
      : null;

  const handleExportJson = () => {
    exportGameStateToFile(gameState);
    setImportFeedback({
      type: 'success',
      message: 'Archivo partida_fcq.json descargado.',
    });
  };

  const handleImportJsonFile = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const normalized = validateAndNormalizeGameState(parsed);
      setGameState(normalized);
      setActiveSession(null);
      setTutorPlan(null);
      setImportFeedback({
        type: 'success',
        message: `Partida restaurada (capítulo ${normalized.capituloActual}, ${normalized.bitacora.length} fichas).`,
      });
    } catch (err) {
      setImportFeedback({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'No se pudo leer el archivo JSON seleccionado.',
      });
    }
  };

  const handleSaveRawJsonState = (normalized: GameState) => {
    setGameState(normalized);
    setActiveSession(null);
    setTutorPlan(null);
    setImportFeedback({
      type: 'success',
      message: `Cambios JSON guardados (capítulo ${normalized.capituloActual}, ${normalized.bitacora.length} fichas).`,
    });
  };

  const handleChapterCompleted = ({
    tema,
    rama,
    nuevoResumenHistoria,
    resumenUltimoCapitulo,
    nuevasFichas,
  }: {
    tema: string;
    rama: RamaCientifica;
    nuevoResumenHistoria: string;
    resumenUltimoCapitulo: string;
    nuevasFichas: FichaBitacora[];
  }) => {
    const currentCount = gameState.ejerciciosPorDisciplina?.[rama] ?? 0;
    const earnedXp = getChapterXpReward(currentCount);
    setLastChapterXpEarned({ amount: earnedXp, rama });

    setGameState((prev) => {
      const updatedHistory = [
        ...prev.historialCapitulos,
        {
          capitulo: prev.capituloActual,
          tema,
          rama,
          fecha: getTodayIsoDate(),
        },
      ];
      const { rangoActual } = getRankProgress(
        updatedHistory.length,
        prev.entrenamientosCompletados,
      );
      const prevBranchCount = prev.ejerciciosPorDisciplina?.[rama] ?? 0;
      const xpToAdd = getChapterXpReward(prevBranchCount);
      return {
        ...prev,
        capituloActual: prev.capituloActual + 1,
        rangoInvestigador: rangoActual,
        resumenHistoria: nuevoResumenHistoria,
        ultimoCapituloResumen: resumenUltimoCapitulo,
        xpDisciplinas: {
          ...prev.xpDisciplinas,
          [rama]: (prev.xpDisciplinas?.[rama] ?? 0) + xpToAdd,
        },
        ejerciciosPorDisciplina: {
          ...prev.ejerciciosPorDisciplina,
          [rama]: prevBranchCount + 1,
        },
        historialCapitulos: updatedHistory,
        bitacora: [...prev.bitacora, ...nuevasFichas],
      };
    });
  };

  const handleTrainingCompleted = (rama: RamaCientifica, grantsRewards = true) => {
    if (!grantsRewards) return;
    setGameState((prev) => {
      const nextTrainings = prev.entrenamientosCompletados + 1;
      const { rangoActual } = getRankProgress(prev.historialCapitulos.length, nextTrainings);
      const prevBranchCount = prev.ejerciciosPorDisciplina?.[rama] ?? 0;
      const xpToAdd = getExerciseXpReward(prevBranchCount);
      return {
        ...prev,
        entrenamientosCompletados: nextTrainings,
        rangoInvestigador: rangoActual,
        xpDisciplinas: {
          ...prev.xpDisciplinas,
          [rama]: (prev.xpDisciplinas?.[rama] ?? 0) + xpToAdd,
        },
        ejerciciosPorDisciplina: {
          ...prev.ejerciciosPorDisciplina,
          [rama]: prevBranchCount + 1,
        },
      };
    });
  };

  const handleUpdateChapterCategory = (
    indexToUpdate: number,
    nextRama: RamaCientifica,
    syncFichas = false,
  ) => {
    setGameState((prev) => {
      const targetChapter = prev.historialCapitulos[indexToUpdate];
      if (!targetChapter) return prev;

      const updatedHistory = prev.historialCapitulos.map((item, idx) =>
        idx === indexToUpdate ? { ...item, rama: nextRama } : item,
      );

      const updatedBitacora = syncFichas
        ? prev.bitacora.map((ficha) =>
            ficha.capitulo === targetChapter.capitulo ? { ...ficha, rama: nextRama } : ficha,
          )
        : prev.bitacora;

      return {
        ...prev,
        historialCapitulos: updatedHistory,
        bitacora: updatedBitacora,
      };
    });
  };

  const handleUpdateActiveChapterBranch = (capitulo: number, nextRama: RamaCientifica) => {
    setGameState((prev) => ({
      ...prev,
      historialCapitulos: prev.historialCapitulos.map((item) =>
        item.capitulo === capitulo ? { ...item, rama: nextRama } : item,
      ),
      bitacora: prev.bitacora.map((ficha) =>
        ficha.capitulo === capitulo ? { ...ficha, rama: nextRama } : ficha,
      ),
    }));
  };

  const handleDeleteHistoryChapter = (indexToRemove: number) => {
    setGameState((prev) => {
      const updatedHistory = prev.historialCapitulos.filter((_, idx) => idx !== indexToRemove);
      const { rangoActual } = getRankProgress(
        updatedHistory.length,
        prev.entrenamientosCompletados,
      );
      const highestCompleted = updatedHistory.reduce(
        (max, item) => Math.max(max, item.capitulo),
        0,
      );
      return {
        ...prev,
        capituloActual: highestCompleted + 1,
        rangoInvestigador: rangoActual,
        historialCapitulos: updatedHistory,
      };
    });
  };

  const handleAddManualBitacora = (ficha: FichaBitacora) => {
    setGameState((prev) => ({
      ...prev,
      bitacora: [ficha, ...prev.bitacora],
    }));
  };

  const handleUpdateBitacoraCategory = (
    id: string,
    nextRama: RamaCientifica,
    nextTipo: TipoBitacora,
  ) => {
    setGameState((prev) => ({
      ...prev,
      bitacora: prev.bitacora.map((entry) =>
        entry.id === id ? { ...entry, rama: nextRama, tipo: nextTipo } : entry,
      ),
    }));
  };

  const handleDeleteBitacoraEntry = (id: string) => {
    setGameState((prev) => ({
      ...prev,
      bitacora: prev.bitacora.filter((entry) => entry.id !== id),
    }));
  };

  const handleStartSuggestedChapter = (mission: GeneratedMission) => {
    setLastChapterXpEarned(null);
    setActiveSession({
      mission,
      intentoUsuario: '',
      respuestaInteractiva: createDefaultRespuestaInteractiva(
        mission.ejercicioInteractivo.atomosPaleta,
      ),
      lastFeedback: null,
      completedChapter: false,
    });
    setActiveView('mision');
  };

  const handleResetGame = () => {
    setGameState(createInitialGameState());
    setActiveSession(null);
    setActiveTraining(null);
    setLastChapterXpEarned(null);
    setTutorPlan(null);
    setActiveView('mision');
    setImportFeedback({
      type: 'success',
      message: 'Partida reiniciada al capítulo 01.',
    });
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#070b10] text-slate-100 flex flex-col lg:flex-row">
        <header className="lg:hidden sticky top-0 z-30 h-14 bg-[#0d141d]/95 backdrop-blur-xs border-b border-[#1d2b3a] px-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="p-2 -ml-2 rounded-lg text-slate-300 hover:bg-[#15202e] hover:text-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
              aria-label="Abrir navegación"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="font-display font-bold text-sm tracking-tight text-slate-50 truncate">
              Field Protocol // 8
            </span>
          </div>

          <span className="font-mono text-xs tabular-nums text-teal-400 whitespace-nowrap shrink-0">
            Cap. {String(gameState.capituloActual).padStart(2, '0')} · {gameState.bitacora.length} fichas
          </span>
        </header>

        <Sidebar
          activeView={activeView}
          onSelectView={setActiveView}
          capituloActual={gameState.capituloActual}
          totalBitacora={gameState.bitacora.length}
          rankProgress={rankProgress}
          xpDisciplinas={gameState.xpDisciplinas}
          onExportJson={handleExportJson}
          onImportJsonFile={handleImportJsonFile}
          importFeedback={importFeedback}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />

        <main className="relative flex-1 min-w-0 overflow-hidden bg-[#070b10] px-4 py-6 sm:px-8 sm:py-8 lg:px-10 lg:py-10">
          <LabBackdrop />

          <div className="relative z-10">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeView}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              >
                {activeView === 'mision' && (
                  <MissionView
                    capituloActual={gameState.capituloActual}
                    resumenHistoria={gameState.resumenHistoria}
                    ultimoCapituloResumen={gameState.ultimoCapituloResumen}
                    ultimoCapituloInfo={ultimoCapituloInfo}
                    activeSession={activeSession}
                    lastChapterXpEarned={lastChapterXpEarned}
                    onSessionChange={(nextSession) => {
                      if (!nextSession) {
                        setLastChapterXpEarned(null);
                      }
                      setActiveSession(nextSession);
                    }}
                    onChapterCompleted={handleChapterCompleted}
                    onUpdateActiveChapterBranch={handleUpdateActiveChapterBranch}
                    onOpenBitacora={() => setActiveView('bitacora')}
                  />
                )}

                {activeView === 'entrenamiento' && (
                  <EntrenamientoView
                    bitacora={gameState.bitacora}
                    historialCapitulos={gameState.historialCapitulos}
                    resumenHistoria={gameState.resumenHistoria}
                    entrenamientosCompletados={gameState.entrenamientosCompletados}
                    ejerciciosPorDisciplina={gameState.ejerciciosPorDisciplina}
                    activeTraining={activeTraining}
                    onTrainingChange={setActiveTraining}
                    onTrainingCompleted={handleTrainingCompleted}
                    onGoToMission={() => setActiveView('mision')}
                  />
                )}

                {activeView === 'tutor' && (
                  <TutorView
                    gameState={gameState}
                    tutorPlan={tutorPlan}
                    onTutorPlanChange={setTutorPlan}
                    hasUnfinishedMission={Boolean(activeSession && !activeSession.completedChapter)}
                    unfinishedChapterNumber={activeSession?.mission.capitulo}
                    onStartSuggestedChapter={handleStartSuggestedChapter}
                  />
                )}

                {activeView === 'bitacora' && (
                  <BitacoraView
                    bitacora={gameState.bitacora}
                    capituloActual={gameState.capituloActual}
                    onAddManualEntry={handleAddManualBitacora}
                    onUpdateEntryCategory={handleUpdateBitacoraCategory}
                    onDeleteEntry={handleDeleteBitacoraEntry}
                  />
                )}

                {activeView === 'historial' && (
                  <HistorialView
                    gameState={gameState}
                    onExportJson={handleExportJson}
                    onImportJsonFile={handleImportJsonFile}
                    onSaveJsonState={handleSaveRawJsonState}
                    onUpdateChapterCategory={handleUpdateChapterCategory}
                    onDeleteChapter={handleDeleteHistoryChapter}
                    onResetGame={handleResetGame}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
      </div>
    </MotionConfig>
  );
}
