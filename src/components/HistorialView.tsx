import React, { useRef, useState } from 'react';
import { Check, Copy, Download, History, RotateCcw, Upload } from 'lucide-react';
import type { GameState, RamaCientifica } from '../types.ts';

interface HistorialViewProps {
  gameState: GameState;
  onExportJson: () => void;
  onImportJsonFile: (file: File) => void;
  onResetGame: () => void;
}

const BRANCH_COLOR_TEXT: Record<RamaCientifica, string> = {
  Química: 'text-emerald-400',
  Física: 'text-cyan-400',
  Biología: 'text-amber-400',
};

export function HistorialView({
  gameState,
  onExportJson,
  onImportJsonFile,
  onResetGame,
}: HistorialViewProps) {
  const [copied, setCopied] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const formattedJson = JSON.stringify(gameState, null, 2);

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(formattedJson);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored if blocked by permissions
    }
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      onImportJsonFile(file);
    }
    event.target.value = '';
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <header className="space-y-1.5">
        <p className="text-xs font-mono tabular-nums text-slate-400">
          Capítulos Superados: {gameState.historialCapitulos.length}
        </p>
        <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-50">
          Historial y Respaldo JSON
        </h2>
        <p className="text-sm text-slate-300">
          Registro cronológico de tu progreso en las Sierras de Córdoba y exportación portátil de partida.
        </p>
      </header>

      <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-3">
        <h3 className="font-display text-base font-semibold text-slate-100">
          Resumen Narrativo Acumulado
        </h3>
        <p className="text-sm sm:text-base leading-relaxed text-slate-200">
          {gameState.resumenHistoria}
        </p>
      </section>

      <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
        <h3 className="font-display text-base font-semibold text-slate-100">
          Línea de Tiempo de Capítulos Superados
        </h3>

        {gameState.historialCapitulos.length === 0 ? (
          <div className="rounded-lg bg-slate-950 border border-slate-800 p-8 text-center space-y-2">
            <History className="h-7 w-7 text-slate-500 mx-auto" />
            <p className="text-sm font-medium text-slate-300">
              Aún no completaste ningún capítulo
            </p>
            <p className="text-xs text-slate-400">
              Cada misión resuelta quedará registrada aquí con su disciplina y fecha.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-800 border border-slate-800 rounded-lg bg-slate-950 overflow-hidden">
            {gameState.historialCapitulos.map((item) => (
              <div
                key={`${item.capitulo}-${item.tema}-${item.fecha}`}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3.5"
              >
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-mono text-xs tabular-nums text-slate-400">
                    Cap. {String(item.capitulo).padStart(2, '0')}
                  </span>
                  <span className={`text-xs font-semibold ${BRANCH_COLOR_TEXT[item.rama]}`}>
                    {item.rama}
                  </span>
                  <span className="text-sm font-medium text-slate-100">{item.tema}</span>
                </div>
                <span className="font-mono text-xs tabular-nums text-slate-400 shrink-0">
                  {item.fecha}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-100">
              Estado JSON Crudo
            </h3>
            <p className="text-xs text-slate-400">
              Respaldo automático en navegador. Exportá o importá este archivo entre dispositivos.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyJson}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 transition-colors whitespace-nowrap"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Copiado' : 'Copiar JSON'}</span>
            </button>

            <button
              type="button"
              onClick={onExportJson}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-cyan-500 hover:bg-cyan-400 text-slate-950 transition-colors whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Exportar</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-slate-950 hover:bg-slate-800 text-slate-200 border border-slate-800 transition-colors whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Importar</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>
        </div>

        <pre className="rounded-lg bg-slate-950 border border-slate-800 p-4 font-mono text-xs leading-relaxed text-slate-300 overflow-x-auto max-h-96">
          {formattedJson}
        </pre>

        <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-400">
            ¿Querés empezar una campaña nueva desde el Capítulo 1?
          </p>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium text-rose-300 hover:bg-rose-950/40 border border-rose-900/60 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reiniciar Partida</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onResetGame();
                  setConfirmReset(false);
                }}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white whitespace-nowrap"
              >
                Confirmar Reinicio
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-3.5 py-2 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 whitespace-nowrap"
              >
                Cancelar
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
