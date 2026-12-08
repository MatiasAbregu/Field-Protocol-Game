import React, { useRef } from 'react';
import {
  BookOpen,
  Compass,
  Download,
  FileJson,
  Upload,
  X,
} from 'lucide-react';
import type { AppView } from '../types.ts';

interface SidebarProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  capituloActual: number;
  totalBitacora: number;
  onExportJson: () => void;
  onImportJsonFile: (file: File) => void;
  importFeedback: { type: 'success' | 'error'; message: string } | null;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: { id: AppView; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'mision', label: 'Misión Activa', icon: Compass },
  { id: 'bitacora', label: 'Bitácora Científica', icon: BookOpen },
  { id: 'historial', label: 'Historial y Datos JSON', icon: FileJson },
];

export function Sidebar({
  activeView,
  onSelectView,
  capituloActual,
  totalBitacora,
  onExportJson,
  onImportJsonFile,
  importFeedback,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      onImportJsonFile(file);
    }
    event.target.value = '';
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-slate-900 border-r border-slate-800 p-5">
      <div className="space-y-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-lg font-bold tracking-tight text-slate-50 whitespace-nowrap">
              FCQ // PROTOCOL
            </h1>
            <p className="mt-0.5 text-xs text-slate-400">Entrenamiento Cognitivo</p>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
            aria-label="Cerrar menú"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="space-y-1.5" aria-label="Navegación principal">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectView(item.id);
                  onCloseMobile();
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 ${
                  isActive
                    ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/40'
                    : 'text-slate-300 border border-transparent hover:bg-slate-800/70 hover:text-slate-100'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-cyan-400' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <section
          aria-label="Estado de campaña"
          className="rounded-lg bg-slate-950 border border-slate-800 p-4 space-y-3"
        >
          <p className="text-xs font-medium text-slate-400">Estado del Perito</p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="text-xs text-slate-400">Capítulo Actual</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-50">
                {String(capituloActual).padStart(2, '0')}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Bitácora</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-cyan-400">
                {totalBitacora}
              </p>
            </div>
          </div>
        </section>
      </div>

      <div className="space-y-3 pt-6 border-t border-slate-800">
        <p className="text-xs font-medium text-slate-400">Archivo de Partida Local</p>

        <div className="grid grid-cols-1 gap-2.5">
          <button
            type="button"
            onClick={onExportJson}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
          >
            <Download className="h-4 w-4 text-cyan-400 shrink-0" />
            <span>Exportar JSON</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-slate-950 hover:bg-slate-800 text-slate-200 border border-slate-800 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
          >
            <Upload className="h-4 w-4 text-slate-400 shrink-0" />
            <span>Importar JSON</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>

        {importFeedback && (
          <p
            role="status"
            className={`text-xs leading-relaxed rounded-md px-3 py-2 border ${
              importFeedback.type === 'success'
                ? 'bg-emerald-950/40 border-emerald-800/60 text-emerald-300'
                : 'bg-rose-950/40 border-rose-800/60 text-rose-300'
            }`}
          >
            {importFeedback.message}
          </p>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block lg:w-72 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/80 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
