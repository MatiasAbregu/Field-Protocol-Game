import { useEffect, useState } from 'react';
import { Menu } from 'lucide-react';
import { BitacoraView } from './components/BitacoraView.tsx';
import { HistorialView } from './components/HistorialView.tsx';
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
        message: `Partida restaurada (Capítulo ${normalized.capituloActual}, ${normalized.bitacora.length} fichas).`,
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
    setGameState((prev) => ({
      capituloActual: prev.capituloActual + 1,
      resumenHistoria: nuevoResumenHistoria,
      historialCapitulos: [
        ...prev.historialCapitulos,
        {
          capitulo: prev.capituloActual,
          tema,
          rama,
          fecha: getTodayIsoDate(),
        },
      ],
      bitacora: [...prev.bitacora, ...nuevasFichas],
    }));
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
      message: 'Partida reiniciada al Capítulo 01.',
    });
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col lg:flex-row">
      <header className="lg:hidden sticky top-0 z-30 h-14 bg-slate-900/95 backdrop-blur-xs border-b border-slate-800 px-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="p-2 -ml-2 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
            aria-label="Abrir navegación"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="font-display font-bold text-sm tracking-tight text-slate-50 truncate">
            FCQ // PROTOCOL
          </span>
        </div>

        <span className="font-mono text-xs tabular-nums text-cyan-400 whitespace-nowrap shrink-0">
          Cap. {String(gameState.capituloActual).padStart(2, '0')} · {gameState.bitacora.length} fichas
        </span>
      </header>

      <Sidebar
        activeView={activeView}
        onSelectView={setActiveView}
        capituloActual={gameState.capituloActual}
        totalBitacora={gameState.bitacora.length}
        onExportJson={handleExportJson}
        onImportJsonFile={handleImportJsonFile}
        importFeedback={importFeedback}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <main className="flex-1 min-w-0 px-4 py-6 sm:px-8 sm:py-8 lg:px-10 lg:py-10">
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
            onResetGame={handleResetGame}
          />
        )}
      </main>
    </div>
  );
}
