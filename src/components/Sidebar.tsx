import React, { useEffect, useRef, useState } from 'react';
import {
  Atom,
  Award,
  Compass,
  Dna,
  Download,
  FlaskConical,
  RefreshCw,
  Sigma,
  Target,
  TestTube2,
  Upload,
  X,
} from 'lucide-react';
import type { AppView, DesktopUpdateStatus, RamaCientifica } from '../types.ts';
import {
  CHAPTERS_PER_RANK,
  type RankProgress,
  getDisciplineLevelProgress,
} from '../utils/storage.ts';
import { PlateCorners } from './SpecimenPlate.tsx';

interface SidebarProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  capituloActual: number;
  totalBitacora: number;
  rankProgress: RankProgress;
  xpDisciplinas: Record<RamaCientifica, number>;
  onExportJson: () => void;
  onImportJsonFile: (file: File) => void;
  importFeedback: { type: 'success' | 'error'; message: string } | null;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: { id: AppView; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'mision', label: 'Misión activa', icon: FlaskConical },
  { id: 'bitacora', label: 'Bitácora científica', icon: Atom },
  { id: 'tutor', label: 'Tutor', icon: Compass },
  { id: 'entrenamiento', label: 'Campo de entrenamiento', icon: Target },
  { id: 'historial', label: 'Historial y datos JSON', icon: TestTube2 },
];

const DISCIPLINE_ROWS: {
  rama: RamaCientifica;
  icon: React.ComponentType<{ className?: string }>;
  textClass: string;
  barClass: string;
}[] = [
  { rama: 'Química', icon: FlaskConical, textClass: 'text-emerald-400', barClass: 'bg-emerald-400' },
  { rama: 'Física', icon: Atom, textClass: 'text-sky-400', barClass: 'bg-sky-400' },
  { rama: 'Biología', icon: Dna, textClass: 'text-amber-400', barClass: 'bg-amber-400' },
  { rama: 'Matemáticas', icon: Sigma, textClass: 'text-violet-400', barClass: 'bg-violet-400' },
];

export function Sidebar({
  activeView,
  onSelectView,
  capituloActual,
  totalBitacora,
  rankProgress,
  xpDisciplinas,
  onExportJson,
  onImportJsonFile,
  importFeedback,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const desktopBridge = typeof window !== 'undefined' ? window.desktopUpdater : undefined;
  const [appVersion, setAppVersion] = useState<string>('');
  const [updateStatus, setUpdateStatus] = useState<DesktopUpdateStatus>({ state: 'idle' });

  useEffect(() => {
    if (!desktopBridge) return;
    let active = true;
    desktopBridge.getAppVersion().then((ver) => {
      if (active) setAppVersion(ver);
    }).catch(() => {});
    const unsubscribe = desktopBridge.onUpdateStatus((status) => {
      if (active) setUpdateStatus(status);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [desktopBridge]);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      onImportJsonFile(file);
    }
    event.target.value = '';
  };

  const progressPercentage = Math.round(
    (rankProgress.progresoEnTramo / CHAPTERS_PER_RANK) * 100,
  );

  const sidebarContent = (
    <div className="flex min-h-full flex-col justify-between bg-[#0d141d] border-r border-[#1d2b3a] p-5 gap-6">
      <div className="space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#070b10] border border-teal-800/70 flex items-center justify-center shrink-0">
              <FlaskConical className="h-4 w-4 text-teal-400" />
            </div>
            <div>
              <h1 className="font-display text-lg font-bold tracking-tight text-slate-50 whitespace-nowrap">
                Field Protocol // 8
              </h1>
              <p className="text-xs text-slate-400">Laboratorio de campo</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden rounded-lg p-1.5 text-slate-400 hover:bg-[#15202e] hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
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
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                  isActive
                    ? 'bg-teal-500/15 text-teal-300 border border-teal-500/45'
                    : 'text-slate-300 border border-transparent hover:bg-[#141f2c] hover:text-slate-100'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-teal-400' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <section
          aria-label="Estado del investigador"
          className="lab-plate rounded-lg overflow-hidden p-4 space-y-4"
        >
          <div
            aria-hidden="true"
            className="absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-teal-400/55 to-transparent"
          />
          <PlateCorners />

          <p className="text-xs font-medium text-slate-400">Estado del investigador</p>

          <div className="space-y-2 pb-3 border-b border-[#172433]">
            <div className="flex items-center gap-2">
              <Award className="h-4 w-4 text-teal-400 shrink-0" />
              <span className="text-sm font-semibold text-slate-100">
                {rankProgress.rangoActual}
              </span>
            </div>

            <div className="space-y-1">
              <div className="w-full h-1.5 bg-[#15202e] rounded-full overflow-hidden">
                <div
                  className="h-full bg-teal-500 transition-all duration-200"
                  style={{ width: `${progressPercentage}%` }}
                />
              </div>
              <div className="h-1.5 w-full lab-ruler-ticks opacity-65" aria-hidden="true" />
            </div>

            <p className="text-xs text-slate-400 leading-snug">
              {rankProgress.siguienteRango ? (
                <>
                  Falta{rankProgress.faltanParaAscenso === 1 ? '' : 'n'}{' '}
                  <span className="font-mono tabular-nums text-slate-200">
                    {rankProgress.faltanParaAscenso}
                  </span>{' '}
                  avance{rankProgress.faltanParaAscenso === 1 ? '' : 's'} para{' '}
                  <span className="text-slate-300">{rankProgress.siguienteRango}</span>
                </>
              ) : (
                'Rango máximo de investigación alcanzado'
              )}
            </p>
            {rankProgress.entrenamientosCompletados > 0 && (
              <p className="text-[11px] font-mono tabular-nums text-slate-400">
                Prácticas completadas: {rankProgress.entrenamientosCompletados}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="text-xs text-slate-400">Capítulo actual</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-50">
                {String(capituloActual).padStart(2, '0')}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-400">Bitácora</p>
              <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-teal-400">
                {totalBitacora}
              </p>
            </div>
          </div>
        </section>

        <section
          aria-label="Experiencia en la disciplina"
          className="lab-plate rounded-lg overflow-hidden p-4 space-y-3"
        >
          <PlateCorners />
          <p className="text-xs font-medium text-slate-400">Experiencia en la disciplina</p>

          <div className="space-y-3">
            {DISCIPLINE_ROWS.map((row) => {
              const Icon = row.icon;
              const xp = xpDisciplinas[row.rama] ?? 0;
              const progress = getDisciplineLevelProgress(xp);
              return (
                <div key={row.rama} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className={`inline-flex items-center gap-1.5 font-medium ${row.textClass}`}>
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span>{row.rama}</span>
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-slate-300">
                      Nv. {progress.nivel} · {progress.xpTotal} XP
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-[#15202e] rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-200 ${row.barClass}`}
                      style={{ width: `${progress.porcentaje}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <div className="space-y-3 pt-6 border-t border-[#1d2b3a]">
        <p className="text-xs font-medium text-slate-400">Archivo de partida local</p>

        <div className="grid grid-cols-1 gap-2.5">
          <button
            type="button"
            onClick={onExportJson}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-[#131e2b] hover:bg-[#1a293a] text-slate-100 border border-[#24364a] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
          >
            <Download className="h-4 w-4 text-teal-400 shrink-0" />
            <span>Exportar JSON</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-[#070b10] hover:bg-[#131e2b] text-slate-200 border border-[#1d2b3a] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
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

        {desktopBridge && (
          <div className="pt-3 border-t border-[#172433] space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
              <span>Versión de escritorio</span>
              <span className="font-mono tabular-nums text-slate-300">
                {appVersion ? `v${appVersion}` : '—'}
              </span>
            </div>

            {updateStatus.state === 'available' && (
              <button
                type="button"
                onClick={() => desktopBridge.downloadUpdate()}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold bg-teal-500 hover:bg-teal-400 text-slate-950 transition-colors"
              >
                <Download className="h-3.5 w-3.5 shrink-0" />
                <span>Descargar v{updateStatus.version}</span>
              </button>
            )}

            {updateStatus.state === 'downloading' && (
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs text-slate-300">
                  <span>Descargando actualización...</span>
                  <span className="font-mono tabular-nums">
                    {Math.round(updateStatus.percent ?? 0)}%
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-[#15202e] overflow-hidden">
                  <div
                    className="h-full bg-teal-500 transition-all duration-150"
                    style={{ width: `${Math.min(100, Math.round(updateStatus.percent ?? 0))}%` }}
                  />
                </div>
              </div>
            )}

            {updateStatus.state === 'downloaded' && (
              <button
                type="button"
                onClick={() => desktopBridge.installUpdate()}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition-colors"
              >
                <RefreshCw className="h-3.5 w-3.5 shrink-0" />
                <span>Reiniciar e instalar</span>
              </button>
            )}

            {(updateStatus.state === 'idle' ||
              updateStatus.state === 'checking' ||
              updateStatus.state === 'not-available' ||
              updateStatus.state === 'error') && (
              <button
                type="button"
                disabled={updateStatus.state === 'checking'}
                onClick={() => desktopBridge.checkForUpdates()}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium bg-[#070b10] hover:bg-[#131e2b] disabled:opacity-60 text-slate-300 border border-[#1d2b3a] transition-colors"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 shrink-0 ${
                    updateStatus.state === 'checking' ? 'animate-spin text-teal-400' : ''
                  }`}
                />
                <span>
                  {updateStatus.state === 'checking'
                    ? 'Buscando actualizaciones...'
                    : 'Buscar actualizaciones'}
                </span>
              </button>
            )}

            {updateStatus.message && updateStatus.state !== 'available' && updateStatus.state !== 'downloading' && (
              <p className="text-xs text-slate-400 leading-snug">{updateStatus.message}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block lg:w-72 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#070b10]/85 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] h-full overflow-y-auto z-10">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
