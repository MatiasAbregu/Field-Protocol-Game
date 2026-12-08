import { useEffect, useState } from 'react';
import { Menu } from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { BitacoraView } from './components/BitacoraView.tsx';
import { HistorialView } from './components/HistorialView.tsx';
import { LabBackdrop } from './components/LabBackdrop.tsx';
import { MissionView } from './components/MissionView.tsx';
import { Sidebar } from './components/Sidebar.tsx';
import type {
  ActiveMissionSession,
  AppView,
  FichaBitacora,
  GameState,
  RamaCientifica,
} from './types.ts';
import {
  createInitialGameState,
  exportGameStateToFile,
  getRankProgress,
  getTodayIsoDate,
  loadActiveMissionSession,
  loadGameState,
  saveActiveMissionSession,
  saveGameState,
  validateAndNormalizeGameState,
} from './utils/storage.ts';

export default function App() {
  const [gameState, setGameState] = useState<GameState>(() => loadGameState());
  const [activeSession, setActiveSession] = useState<ActiveMissionSession | null>(() =>
    loadActiveMissionSession(),
  );
  const [activeView, setActiveView] = useState<AppView>('mision');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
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

  const rankProgress = getRankProgress(gameState.historialCapitulos.length);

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

  const handleChapterCompleted = ({
    tema,
    rama,
    nuevoResumenHistoria,
    nuevasFichas,
  }: {
    tema: string;
    rama: RamaCientifica;
    nuevoResumenHistoria: string;
    nuevasFichas: FichaBitacora[];
  }) => {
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
      const { rangoActual } = getRankProgress(updatedHistory.length);
      return {
        capituloActual: prev.capituloActual + 1,
        rangoInvestigador: rangoActual,
        resumenHistoria: nuevoResumenHistoria,
        historialCapitulos: updatedHistory,
        bitacora: [...prev.bitacora, ...nuevasFichas],
      };
    });
  };

  const handleDeleteHistoryChapter = (indexToRemove: number) => {
    setGameState((prev) => {
      const updatedHistory = prev.historialCapitulos.filter((_, idx) => idx !== indexToRemove);
      const { rangoActual } = getRankProgress(updatedHistory.length);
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

  const handleDeleteBitacoraEntry = (id: string) => {
    setGameState((prev) => ({
      ...prev,
      bitacora: prev.bitacora.filter((entry) => entry.id !== id),
    }));
  };

  const handleResetGame = () => {
    setGameState(createInitialGameState());
    setActiveSession(null);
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
                    activeSession={activeSession}
                    onSessionChange={setActiveSession}
                    onChapterCompleted={handleChapterCompleted}
                    onOpenBitacora={() => setActiveView('bitacora')}
                  />
                )}

                {activeView === 'bitacora' && (
                  <BitacoraView
                    bitacora={gameState.bitacora}
                    capituloActual={gameState.capituloActual}
                    onAddManualEntry={handleAddManualBitacora}
                    onDeleteEntry={handleDeleteBitacoraEntry}
                  />
                )}

                {activeView === 'historial' && (
                  <HistorialView
                    gameState={gameState}
                    onExportJson={handleExportJson}
                    onImportJsonFile={handleImportJsonFile}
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
