import type {
  EjercicioInteractivo,
  EvaluationAttemptFeedback,
  FichaBitacora,
  GeneratedMission,
  RamaCientifica,
  TipoBitacora,
  TipoEjercicio,
} from '../types.ts';
import { generateUuid } from '../utils/storage.ts';

interface GenerateMissionParams {
  rama: RamaCientifica;
  tema: string;
  capituloActual: number;
  resumenHistoria: string;
}

interface EvaluateMissionParams {
  rama: RamaCientifica;
  tema: string;
  capituloActual: number;
  resumenHistoria: string;
  tituloMision: string;
  escenarioProblema: string;
  solucionReferencia: string;
  tipoEjercicio: TipoEjercicio;
  resumenInteractivo: string;
  intentoUsuario: string;
}

const VALID_EXERCISE_TYPES = new Set<TipoEjercicio>([
  'opcion_multiple',
  'constructor_molecular',
  'armado_formula',
  'desarrollo_libre',
]);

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

  const tituloMision = typeof data.tituloMision === 'string' ? data.tituloMision.trim() : '';
  const guia = data.guiaBriefing ?? {};
  const tecnicismo = typeof guia.tecnicismo === 'string' ? guia.tecnicismo.trim() : '';
  const naturalidad = typeof guia.naturalidad === 'string' ? guia.naturalidad.trim() : '';
  const ejemplosVidaReal =
    typeof guia.ejemplosVidaReal === 'string' ? guia.ejemplosVidaReal.trim() : '';
  const escenarioProblema =
    typeof data.escenarioProblema === 'string' ? data.escenarioProblema.trim() : '';
  const solucionReferencia =
    typeof data.solucionReferencia === 'string' ? data.solucionReferencia.trim() : '';

  if (
    !tituloMision ||
    !tecnicismo ||
    !naturalidad ||
    !ejemplosVidaReal ||
    !escenarioProblema ||
    !solucionReferencia
  ) {
    throw new Error(
      'La respuesta del servidor llegó incompleta. Volvé a presionar "Generar capítulo".',
    );
  }

  const rawEj = data.ejercicioInteractivo ?? {};
  const tipo: TipoEjercicio = VALID_EXERCISE_TYPES.has(rawEj.tipo)
    ? rawEj.tipo
    : 'desarrollo_libre';

  const ejercicioInteractivo: EjercicioInteractivo = {
    tipo,
    preguntaGuia:
      typeof rawEj.preguntaGuia === 'string' && rawEj.preguntaGuia.trim()
        ? rawEj.preguntaGuia.trim()
        : 'Analizá el escenario y resolvé el problema en la pizarra.',
    opciones: Array.isArray(rawEj.opciones) ? rawEj.opciones : [],
    atomosPaleta: Array.isArray(rawEj.atomosPaleta) ? rawEj.atomosPaleta : [],
    bloquesFormula: Array.isArray(rawEj.bloquesFormula) ? rawEj.bloquesFormula : [],
    aspectosDesarrollo: Array.isArray(rawEj.aspectosDesarrollo) ? rawEj.aspectosDesarrollo : [],
  };

  return {
    capitulo: params.capituloActual,
    rama: params.rama,
    tema: params.tema,
    tituloMision,
    guiaBriefing: {
      tecnicismo,
      naturalidad,
      ejemplosVidaReal,
    },
    escenarioProblema,
    solucionReferencia,
    ejercicioInteractivo,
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

