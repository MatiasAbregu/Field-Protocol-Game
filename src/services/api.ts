import type {
  EvaluationAttemptFeedback,
  FichaBitacora,
  GeneratedMission,
  RamaCientifica,
  TipoBitacora,
} from '../types.ts';
import { generateUuid } from '../utils/storage.ts';

interface GenerateMissionParams {
  rama: RamaCientifica;
  tema: string;
  apunte: string;
  capituloActual: number;
  resumenHistoria: string;
}

interface EvaluateMissionParams {
  rama: RamaCientifica;
  tema: string;
  apunte: string;
  capituloActual: number;
  resumenHistoria: string;
  tituloMision: string;
  escenarioProblema: string;
  solucionReferencia: string;
  intentoUsuario: string;
}

export async function generateMissionChapter(params: GenerateMissionParams): Promise<GeneratedMission> {
  const response = await fetch('/api/mission/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'No se pudo generar el capítulo.');
  }

  return {
    capitulo: params.capituloActual,
    rama: params.rama,
    tema: params.tema,
    apunte: params.apunte,
    tituloMision: data.tituloMision,
    briefingTecnico: data.briefingTecnico,
    escenarioProblema: data.escenarioProblema,
    solucionReferencia: data.solucionReferencia,
  };
}

export async function evaluateMissionAttempt(
  params: EvaluateMissionParams,
): Promise<EvaluationAttemptFeedback> {
  const response = await fetch('/api/mission/evaluate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : 'No se pudo evaluar la solución.');
  }

  const rawFichas = Array.isArray(data.nuevasFichas) ? data.nuevasFichas : [];
  const nuevasFichas: FichaBitacora[] = rawFichas.map(
    (item: {
      tipo: TipoBitacora;
      nombre: string;
      expresion: string;
      explicacion: string;
      usoCotidiano: string;
    }) => ({
      id: generateUuid(),
      tipo: item.tipo,
      nombre: item.nombre,
      expresion: item.expresion,
      explicacion: item.explicacion,
      usoCotidiano: item.usoCotidiano,
      rama: params.rama,
      capitulo: params.capituloActual,
    }),
  );

  return {
    esCorrecto: Boolean(data.esCorrecto),
    narrativaResultado: String(data.narrativaResultado ?? ''),
    pistaSocratica: String(data.pistaSocratica ?? ''),
    nuevoResumenHistoria: String(data.nuevoResumenHistoria ?? ''),
    nuevasFichas,
  };
}
