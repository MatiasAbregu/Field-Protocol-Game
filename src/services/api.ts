import type {
  EjercicioInteractivo,
  EvaluationAttemptFeedback,
  FichaBitacora,
  GeneratedMission,
  GameState,
  RamaCientifica,
  TipoBitacora,
  TipoEjercicio,
  TutorPlan,
} from '../types.ts';
import { generateUuid, getTodayIsoDate } from '../utils/storage.ts';

interface TrainingContextPayload {
  fichaNombre?: string;
  fichaExpresion?: string;
  fichaExplicacion?: string;
  capituloPrevio?: number;
  temaPrevio?: string;
}

interface GenerateMissionParams {
  rama: RamaCientifica;
  tema: string;
  capituloActual: number;
  resumenHistoria: string;
  mode?: 'campana' | 'entrenamiento_ficha' | 'entrenamiento_capitulo';
  contextoEntrenamiento?: TrainingContextPayload;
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
  esEntrenamiento?: boolean;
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

  const rawFichas = !params.esEntrenamiento && Array.isArray(data.nuevasFichas)
    ? data.nuevasFichas
    : [];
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
    resumenUltimoCapitulo: String(data.resumenUltimoCapitulo ?? ''),
    nuevasFichas,
  };
}

export async function fetchTutorPlan(gameState: GameState): Promise<TutorPlan> {
  const response = await fetch('/api/tutor/guide', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      capituloActual: gameState.capituloActual,
      rangoInvestigador: gameState.rangoInvestigador,
      resumenHistoria: gameState.resumenHistoria,
      entrenamientosCompletados: gameState.entrenamientosCompletados,
      historialCapitulos: gameState.historialCapitulos.slice(-24),
      bitacora: gameState.bitacora.slice(0, 40).map((f) => ({
        nombre: f.nombre,
        rama: f.rama,
        tipo: f.tipo,
        capitulo: f.capitulo,
      })),
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof data.error === 'string' ? data.error : 'No se pudo consultar al tutor científico.',
    );
  }

  const diagnosticoGeneral =
    typeof data.diagnosticoGeneral === 'string' ? data.diagnosticoGeneral.trim() : '';
  const rawQuote = data.fraseMotivacional ?? {};
  const orientaciones = Array.isArray(data.orientaciones) ? data.orientaciones : [];

  if (!diagnosticoGeneral || orientaciones.length === 0) {
    throw new Error('La respuesta del tutor llegó incompleta. Intentá nuevamente.');
  }

  return {
    diagnosticoGeneral,
    fraseMotivacional: {
      texto:
        typeof rawQuote.texto === 'string' && rawQuote.texto.trim()
          ? rawQuote.texto.trim()
          : 'La curiosidad disciplinada es el motor de todo descubrimiento.',
      autor:
        typeof rawQuote.autor === 'string' && rawQuote.autor.trim()
          ? rawQuote.autor.trim()
          : 'Marie Curie',
      disciplina:
        typeof rawQuote.disciplina === 'string' && rawQuote.disciplina.trim()
          ? rawQuote.disciplina.trim()
          : 'Física y Química',
    },
    orientaciones,
    generadoEnCapitulo: gameState.capituloActual,
    actualizadoEl: getTodayIsoDate(),
  };
}

export interface DynamicLabScene {
  src: string;
  alt: string;
  caption: string;
}

export async function fetchDynamicLabScenes(rama: RamaCientifica): Promise<DynamicLabScene[]> {
  try {
    const response = await fetch(`/api/media/scenes?rama=${encodeURIComponent(rama)}`);
    if (!response.ok) return [];
    const data = (await response.json()) as { scenes?: DynamicLabScene[] };
    return Array.isArray(data.scenes)
      ? data.scenes.filter((s) => typeof s?.src === 'string' && s.src.startsWith('https://'))
      : [];
  } catch {
    return [];
  }
}

export async function fetchDynamicScientistQuote(
  excludeAutor?: string,
): Promise<{ texto: string; autor: string; disciplina: string } | null> {
  try {
    const query = excludeAutor ? `?exclude=${encodeURIComponent(excludeAutor)}` : '';
    const response = await fetch(`/api/tutor/quote${query}`);
    if (!response.ok) return null;
    const data = (await response.json()) as {
      texto?: string;
      autor?: string;
      disciplina?: string;
    };
    if (typeof data.texto === 'string' && data.texto.trim() && typeof data.autor === 'string') {
      return {
        texto: data.texto.trim(),
        autor: data.autor.trim(),
        disciplina:
          typeof data.disciplina === 'string' && data.disciplina.trim()
            ? data.disciplina.trim()
            : 'Ciencia y Matemáticas',
      };
    }
    return null;
  } catch {
    return null;
  }
}

