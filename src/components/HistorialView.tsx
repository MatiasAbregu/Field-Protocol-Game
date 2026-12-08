import React, { useRef, useState } from 'react';
import { Check, Copy, Download, History, RotateCcw, TestTube2, Trash2, Upload } from 'lucide-react';
import type { GameState, RamaCientifica } from '../types.ts';
import { PlateCorners } from './SpecimenPlate.tsx';

interface HistorialViewProps {
  gameState: GameState;
  onExportJson: () => void;
  onImportJsonFile: (file: File) => void;
  onDeleteChapter: (index: number) => void;
  onResetGame: () => void;
}

const BRANCH_COLOR_TEXT: Record<RamaCientifica, string> = {
  Química: 'text-emerald-400',
  Física: 'text-sky-400',
  Biología: 'text-amber-400',
};

export function HistorialView({
  gameState,
  onExportJson,
  onImportJsonFile,
  onDeleteChapter,
  onResetGame,
}: HistorialViewProps) {
  const [copied, setCopied] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [pendingDeleteIndex, setPendingDeleteIndex] = useState<number | null>(null);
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
          Capítulos superados: {gameState.historialCapitulos.length} · Rango: {gameState.rangoInvestigador}
        </p>
        <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-50">
          Historial y respaldo JSON
        </h2>
        <p className="text-sm text-slate-300">
          Registro cronológico de tu progreso en las Sierras de Córdoba y exportación portátil de partida.
        </p>
      </header>

      <section className="lab-plate rounded-lg overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch">
        <PlateCorners />
        <div className="md:col-span-4 min-h-[160px] bg-[#060a10] border-b md:border-b-0 md:border-r border-[#172433]">
          <img
            src="/src/assets/images/field_station_cordoba_1796712353357.jpg"
            alt="Estación de campo científica en las Sierras de Córdoba"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="md:col-span-8 p-6 sm:p-7 flex flex-col justify-center space-y-2.5">
          <h3 className="font-display text-base font-semibold text-teal-300">
            Resumen narrativo acumulado
          </h3>
          <p className="text-sm sm:text-base leading-relaxed text-slate-200">
            {gameState.resumenHistoria}
          </p>
        </div>
      </section>

      <section className="lab-plate rounded-lg overflow-hidden">
        <PlateCorners />
        <div className="px-6 py-4 bg-[#070c12] border-b border-[#172433] flex items-center gap-2">
          <TestTube2 className="h-4 w-4 text-teal-400 shrink-0" />
          <h3 className="font-display text-base font-semibold text-slate-100">
            Línea de tiempo de capítulos superados
          </h3>
        </div>

        {gameState.historialCapitulos.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <History className="h-7 w-7 text-slate-500 mx-auto" />
            <p className="text-sm font-medium text-slate-300">
              Aún no completaste ningún capítulo
            </p>
            <p className="text-xs text-slate-400">
              Cada misión resuelta quedará registrada acá con su disciplina y fecha.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#172433]">
            {gameState.historialCapitulos.map((item, index) => (
              <div
                key={`${item.capitulo}-${item.tema}-${item.fecha}-${index}`}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-6 py-3.5 hover:bg-[#0d1722]/60 transition-colors"
              >
                <div className="flex flex-wrap items-center gap-3 min-w-0">
                  <span className="font-mono text-xs tabular-nums text-slate-400 shrink-0">
                    Cap. {String(item.capitulo).padStart(2, '0')}
                  </span>
                  <span className={`text-xs font-semibold shrink-0 ${BRANCH_COLOR_TEXT[item.rama]}`}>
                    {item.rama}
                  </span>
                  <span className="text-sm font-medium text-slate-100 break-words">
                    {item.tema}
                  </span>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono text-xs tabular-nums text-slate-400">
                    {item.fecha}
                  </span>

                  {pendingDeleteIndex === index ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteChapter(index);
                          setPendingDeleteIndex(null);
                        }}
                        className="px-2.5 py-1 rounded text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white transition-colors"
                      >
                        Confirmar
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDeleteIndex(null)}
                        className="px-2.5 py-1 rounded text-xs font-medium bg-[#15202e] hover:bg-[#1e2d40] text-slate-200 transition-colors"
                      >
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setPendingDeleteIndex(index)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs text-slate-400 hover:text-rose-400 hover:bg-[#131e2b] transition-colors"
                      aria-label={`Borrar capítulo ${item.capitulo}: ${item.tema}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Borrar</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="lab-plate rounded-lg overflow-hidden">
        <PlateCorners />
        <div className="px-6 py-4 bg-[#070c12] border-b border-[#172433] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-100">
              Estado JSON crudo
            </h3>
            <p className="text-xs text-slate-400">
              Respaldo automático en el navegador. Exportá o importá este archivo entre dispositivos.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyJson}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#131e2b] hover:bg-[#1a293a] text-slate-100 border border-[#24364a] transition-colors whitespace-nowrap"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? 'Copiado' : 'Copiar JSON'}</span>
            </button>

            <button
              type="button"
              onClick={onExportJson}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-teal-500 hover:bg-teal-400 text-slate-950 transition-colors whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Exportar</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-[#070b10] hover:bg-[#131e2b] text-slate-200 border border-[#1d2b3a] transition-colors whitespace-nowrap"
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

        <pre className="bg-[#060a10] p-5 font-mono text-xs leading-relaxed text-slate-300 overflow-x-auto max-h-96">
          {formattedJson}
        </pre>

        <div className="px-6 py-4 border-t border-[#172433] flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-400">
            ¿Querés empezar una campaña nueva desde el capítulo 1?
          </p>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium text-rose-300 hover:bg-rose-950/40 border border-rose-900/60 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reiniciar partida</span>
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
                Confirmar reinicio
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-3.5 py-2 rounded-lg text-xs font-medium bg-[#15202e] hover:bg-[#1e2d40] text-slate-200 whitespace-nowrap"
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

