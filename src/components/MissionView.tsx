import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  FlaskConical,
  HelpCircle,
  Loader2,
  RotateCcw,
  Send,
} from 'lucide-react';
import type { ActiveMissionSession, FichaBitacora, RamaCientifica } from '../types.ts';
import { evaluateMissionAttempt, generateMissionChapter } from '../services/api.ts';

interface MissionViewProps {
  capituloActual: number;
  resumenHistoria: string;
  activeSession: ActiveMissionSession | null;
  onSessionChange: (session: ActiveMissionSession | null) => void;
  onChapterCompleted: (params: {
    tema: string;
    rama: RamaCientifica;
    nuevoResumenHistoria: string;
    nuevasFichas: FichaBitacora[];
  }) => void;
  onOpenBitacora: () => void;
}

const BRANCHES: RamaCientifica[] = ['Química', 'Física', 'Biología'];

const BRANCH_TEXT_CLASS: Record<RamaCientifica, string> = {
  Química: 'text-emerald-400',
  Física: 'text-cyan-400',
  Biología: 'text-amber-400',
};

const FIELD_STATION_IMAGE = '/src/assets/images/field_station_cordoba_1796712353357.jpg';

export function MissionView({
  capituloActual,
  resumenHistoria,
  activeSession,
  onSessionChange,
  onChapterCompleted,
  onOpenBitacora,
}: MissionViewProps) {
  const [rama, setRama] = useState<RamaCientifica>('Química');
  const [tema, setTema] = useState('');
  const [apunte, setApunte] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmResetMission, setConfirmResetMission] = useState(false);
  const [imageLoadFailed, setImageLoadFailed] = useState(false);

  const handleGenerateChapter = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);

    if (tema.trim().length < 3) {
      setErrorMessage('Ingresá el título del tema (mínimo 3 caracteres).');
      return;
    }
    if (apunte.trim().length < 25) {
      setErrorMessage('Pegá el texto de tu apunte o bibliografía (mínimo 25 caracteres) para anclar el desafío.');
      return;
    }

    setIsGenerating(true);
    try {
      const mission = await generateMissionChapter({
        rama,
        tema: tema.trim(),
        apunte: apunte.trim(),
        capituloActual,
        resumenHistoria,
      });

      onSessionChange({
        mission,
        intentoUsuario: '',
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

    const attempt = activeSession.intentoUsuario.trim();
    if (attempt.length < 5) {
      setErrorMessage('Escribí tu planteo, fórmulas y resultado final antes de ejecutar la solución.');
      return;
    }

    setIsEvaluating(true);
    try {
      const feedback = await evaluateMissionAttempt({
        rama: activeSession.mission.rama,
        tema: activeSession.mission.tema,
        apunte: activeSession.mission.apunte,
        capituloActual: activeSession.mission.capitulo,
        resumenHistoria,
        tituloMision: activeSession.mission.tituloMision,
        escenarioProblema: activeSession.mission.escenarioProblema,
        solucionReferencia: activeSession.mission.solucionReferencia,
        intentoUsuario: attempt,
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
    setApunte('');
    setErrorMessage(null);
  };

  const handleAbortActiveMission = () => {
    onSessionChange(null);
    setConfirmResetMission(false);
    setErrorMessage(null);
  };

  if (!activeSession) {
    return (
      <div className="max-w-5xl mx-auto space-y-8">
        <header className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 font-mono tabular-nums">
            <span>Capítulo {String(capituloActual).padStart(2, '0')}</span>
            <span aria-hidden="true">·</span>
            <span>Fase de Carga Temática</span>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-50 text-balance">
            Preparar Unidad de Investigación
          </h2>
          <p className="text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed">
            Cargá la disciplina, el tema y el apunte bibliográfico que querés entrenar. La situación de campo se construirá exclusivamente con ese material.
          </p>
        </header>

        <section
          aria-label="Contexto narrativo actual"
          className="grid grid-cols-1 md:grid-cols-12 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden items-stretch"
        >
          <div className="md:col-span-5 relative min-h-[180px] bg-slate-950">
            {!imageLoadFailed ? (
              <img
                src={FIELD_STATION_IMAGE}
                alt="Estación científica de campo en las Sierras de Córdoba al anochecer"
                referrerPolicy="no-referrer"
                onError={() => setImageLoadFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-slate-950 text-slate-400">
                <FlaskConical className="h-8 w-8 text-cyan-400 mb-2" />
                <span className="text-xs font-medium">Estación Sierras de Córdoba</span>
              </div>
            )}
          </div>
          <div className="md:col-span-7 p-6 flex flex-col justify-center space-y-2.5">
            <p className="text-xs font-medium text-cyan-400">Bitácora de Campaña</p>
            <p className="text-sm sm:text-base text-slate-200 leading-relaxed">{resumenHistoria}</p>
          </div>
        </section>

        <form
          onSubmit={handleGenerateChapter}
          className="bg-slate-900 border border-slate-800 rounded-xl p-6 sm:p-8 space-y-6"
        >
          <div className="space-y-2.5">
            <label className="block text-sm font-medium text-slate-200">
              Disciplina Científica
            </label>
            <div className="inline-flex flex-wrap gap-1.5 p-1 bg-slate-950 border border-slate-800 rounded-lg">
              {BRANCHES.map((branchOption) => {
                const selected = rama === branchOption;
                return (
                  <button
                    key={branchOption}
                    type="button"
                    onClick={() => setRama(branchOption)}
                    className={`px-4 py-2 rounded-md text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 ${
                      selected
                        ? 'bg-cyan-500 text-slate-950 font-semibold'
                        : 'text-slate-300 hover:text-slate-100 hover:bg-slate-800/70'
                    }`}
                  >
                    {branchOption}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="tema-input" className="block text-sm font-medium text-slate-200">
              Título del Tema
            </label>
            <input
              id="tema-input"
              type="text"
              value={tema}
              onChange={(e) => setTema(e.target.value)}
              placeholder="Ej: Estequiometría y Reactivo Limitante, Cinemática MRUV, Ósmosis y Transporte Celular"
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
              disabled={isGenerating}
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-4">
              <label htmlFor="apunte-textarea" className="block text-sm font-medium text-slate-200">
                Bibliografía / Apunte del Capítulo
              </label>
              <span className="font-mono text-xs tabular-nums text-slate-400">
                {apunte.trim().length} caracteres
              </span>
            </div>
            <textarea
              id="apunte-textarea"
              value={apunte}
              onChange={(e) => setApunte(e.target.value)}
              rows={9}
              placeholder="Pegá aquí el contenido de tu libro, guía de estudio o apuntes de clase (leyes, definiciones, fórmulas, reacciones o mecanismos). La misión usará estrictamente este material."
              className="w-full rounded-lg bg-slate-950 border border-slate-800 px-4 py-3 text-sm leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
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
              className="inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:bg-slate-800 disabled:text-slate-400 text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Generando Capítulo...</span>
                </>
              ) : (
                <>
                  <FlaskConical className="h-4 w-4" />
                  <span>Generar Capítulo</span>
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

        {!completedChapter && (
          <div className="shrink-0">
            {!confirmResetMission ? (
              <button
                type="button"
                onClick={() => setConfirmResetMission(true)}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Cambiar Apunte</span>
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
                  className="px-3 py-2 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors whitespace-nowrap"
                >
                  Cancelar
                </button>
              </div>
            )}
          </div>
        )}
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <article className="bg-slate-900 border border-slate-800 rounded-xl p-6 space-y-3">
          <h3 className="font-display text-base font-semibold text-slate-100">
            Briefing Técnico
          </h3>
          <div className="text-sm leading-relaxed text-slate-300 whitespace-pre-line">
            {mission.briefingTecnico}
          </div>
        </article>

        <article className="bg-slate-900 border border-cyan-900/60 rounded-xl p-6 space-y-3">
          <h3 className="font-display text-base font-semibold text-cyan-300">
            Escenario del Problema
          </h3>
          <div className="text-sm leading-relaxed text-slate-100 whitespace-pre-line">
            {mission.escenarioProblema}
          </div>
        </article>
      </div>

      <section className="bg-slate-900 border border-slate-800 rounded-xl p-6 sm:p-8 space-y-5">
        <form onSubmit={handleExecuteSolution} className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="pizarra-textarea" className="text-base font-display font-semibold text-slate-100">
              Pizarra de Resolución
            </label>
            <span className="text-xs text-slate-400">
              Detallá planteo, ecuaciones, unidades y resultado final
            </span>
          </div>

          <textarea
            id="pizarra-textarea"
            value={intentoUsuario}
            onChange={(e) =>
              onSessionChange({
                ...activeSession,
                intentoUsuario: e.target.value,
              })
            }
            rows={8}
            disabled={isEvaluating || completedChapter}
            placeholder="Ejemplo:
1) Identifico los datos relevantes y descarto el distractor...
2) Planteo la ecuación o reacción balanceada...
3) Despeje y cálculo numérico con unidades...
Resultado final: ..."
            className="w-full rounded-lg bg-slate-950 border border-slate-800 px-4 py-3.5 font-mono text-sm leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500 disabled:opacity-75"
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
                className="inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:bg-slate-800 disabled:text-slate-400 text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              >
                {isEvaluating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Evaluando Razonamiento...</span>
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    <span>Ejecutar Solución</span>
                  </>
                )}
              </button>
            </div>
          )}
        </form>

        {lastFeedback && !lastFeedback.esCorrecto && (
          <div
            role="status"
            className="rounded-xl bg-amber-950/25 border border-amber-700/60 p-6 space-y-4"
          >
            <div className="flex items-center gap-2.5 text-amber-300 font-semibold text-sm">
              <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0" />
              <span>Desviación Detectada — Revisá tu Razonamiento</span>
            </div>
            <p className="text-sm leading-relaxed text-slate-200 whitespace-pre-line">
              {lastFeedback.narrativaResultado}
            </p>
            {lastFeedback.pistaSocratica && (
              <div className="pt-4 border-t border-amber-800/40 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                  <HelpCircle className="h-4 w-4 shrink-0" />
                  <span>Guía Socrática</span>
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
            className="rounded-xl bg-emerald-950/25 border border-emerald-700/60 p-6 space-y-5"
          >
            <div className="flex items-center gap-2.5 text-emerald-300 font-semibold text-sm">
              <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
              <span>Intervención Exitosa — Capítulo Superado</span>
            </div>

            <p className="text-sm leading-relaxed text-slate-100 whitespace-pre-line">
              {lastFeedback.narrativaResultado}
            </p>

            {lastFeedback.nuevasFichas.length > 0 && (
              <div className="pt-4 border-t border-emerald-800/40 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                    <BookOpenCheck className="h-4 w-4 shrink-0" />
                    <span>
                      Nuevos Descubrimientos Registrados en Bitácora ({lastFeedback.nuevasFichas.length})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenBitacora}
                    className="text-xs font-medium text-cyan-400 hover:text-cyan-300 underline-offset-4 hover:underline whitespace-nowrap"
                  >
                    Ver Bitácora
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {lastFeedback.nuevasFichas.map((ficha) => (
                    <div
                      key={ficha.id}
                      className="rounded-lg bg-slate-950/80 border border-slate-800 p-3.5 space-y-1.5"
                    >
                      <p className="text-xs text-slate-400">{ficha.tipo}</p>
                      <p className="text-sm font-semibold text-slate-100">{ficha.nombre}</p>
                      <p className="font-mono text-xs text-cyan-300 break-words">{ficha.expresion}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={handleAdvanceChapter}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
              >
                <span>Siguiente Capítulo</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
