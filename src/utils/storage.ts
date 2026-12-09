import type {
  ActiveMissionSession,
  ActiveTrainingSession,
  FichaBitacora,
  GameState,
  HistorialCapitulo,
  RamaCientifica,
  TipoBitacora,
  TutorPlan,
} from '../types.ts';

const STATE_STORAGE_KEY = 'fcq_field_protocol_state_v1';
const SESSION_STORAGE_KEY = 'fcq_field_protocol_active_session_v1';
const TRAINING_SESSION_STORAGE_KEY = 'fcq_field_protocol_training_session_v1';
const TUTOR_PLAN_STORAGE_KEY = 'fcq_field_protocol_tutor_plan_v1';

export const CHAPTERS_PER_RANK = 3;

export const RESEARCHER_RANKS = [
  'Investigador novato',
  'Investigador de campo',
  'Investigador analítico',
  'Investigador sénior',
  'Especialista de laboratorio',
  'Director de investigación',
] as const;

export interface RankProgress {
  rangoActual: string;
  siguienteRango: string | null;
  capitulosCompletados: number;
  entrenamientosCompletados: number;
  totalProgreso: number;
  faltanParaAscenso: number;
  progresoEnTramo: number;
}

export function getRankProgress(
  completedChaptersCount: number,
  completedTrainingsCount = 0,
): RankProgress {
  const chapters = Math.max(0, Math.floor(completedChaptersCount));
  const trainings = Math.max(0, Math.floor(completedTrainingsCount));
  const count = chapters + trainings;
  const rankIndex = Math.min(Math.floor(count / CHAPTERS_PER_RANK), RESEARCHER_RANKS.length - 1);
  const rangoActual = RESEARCHER_RANKS[rankIndex];
  const isMaxRank = rankIndex === RESEARCHER_RANKS.length - 1;
  const siguienteRango = isMaxRank ? null : RESEARCHER_RANKS[rankIndex + 1];
  const progresoEnTramo = isMaxRank ? CHAPTERS_PER_RANK : count % CHAPTERS_PER_RANK;
  const faltanParaAscenso = isMaxRank ? 0 : CHAPTERS_PER_RANK - progresoEnTramo;

  return {
    rangoActual,
    siguienteRango,
    capitulosCompletados: chapters,
    entrenamientosCompletados: trainings,
    totalProgreso: count,
    faltanParaAscenso,
    progresoEnTramo,
  };
}

export const INITIAL_STORY_SUMMARY =
  'Sos un investigador científico asignado a una estación de campo aislada en las Sierras de Córdoba. Debés resolver crisis ambientales, técnicas y médicas usando únicamente rigor científico, materias primas y tu propio razonamiento.';

export function createEmptyBranchMap(): Record<RamaCientifica, number> {
  return {
    Química: 0,
    Física: 0,
    Biología: 0,
    Matemáticas: 0,
  };
}

export function getExerciseXpReward(completedActionsInBranch: number): number {
  const safeCount = Math.max(0, Math.floor(completedActionsInBranch));
  return Math.max(10, Math.round(28 * Math.pow(0.94, safeCount)));
}

export function getChapterXpReward(completedActionsInBranch: number): number {
  return Math.round(getExerciseXpReward(completedActionsInBranch) * 1.5);
}

export interface DisciplineLevelProgress {
  nivel: number;
  xpTotal: number;
  xpEnNivel: number;
  xpParaSiguienteNivel: number;
  porcentaje: number;
}

export function getDisciplineLevelProgress(xpRaw: number): DisciplineLevelProgress {
  const xpTotal = Math.max(0, Math.floor(xpRaw));
  let nivel = 1;
  let remaining = xpTotal;
  let needed = 120;

  while (remaining >= needed && nivel < 99) {
    remaining -= needed;
    nivel += 1;
    needed = Math.round(120 * Math.pow(1.55, nivel - 1));
  }

  const porcentaje = Math.min(100, Math.round((remaining / Math.max(1, needed)) * 100));
  return {
    nivel,
    xpTotal,
    xpEnNivel: remaining,
    xpParaSiguienteNivel: needed,
    porcentaje,
  };
}

export function createInitialGameState(): GameState {
  return {
    capituloActual: 1,
    rangoInvestigador: RESEARCHER_RANKS[0],
    resumenHistoria: INITIAL_STORY_SUMMARY,
    ultimoCapituloResumen: INITIAL_STORY_SUMMARY,
    entrenamientosCompletados: 0,
    xpDisciplinas: createEmptyBranchMap(),
    ejerciciosPorDisciplina: createEmptyBranchMap(),
    historialCapitulos: [],
    bitacora: [],
  };
}

const VALID_BRANCHES: RamaCientifica[] = ['Química', 'Física', 'Biología', 'Matemáticas'];
const VALID_TYPES: TipoBitacora[] = ['Fórmula', 'Molécula', 'Elemento', 'Ley/Concepto'];

function isValidBranch(value: unknown): value is RamaCientifica {
  return typeof value === 'string' && VALID_BRANCHES.includes(value as RamaCientifica);
}

function isValidCardType(value: unknown): value is TipoBitacora {
  return typeof value === 'string' && VALID_TYPES.includes(value as TipoBitacora);
}

export function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function sanitizeLegacyRoleText(text: string): string {
  return text.replace(/\bperito\b/gi, 'investigador');
}

export function validateAndNormalizeGameState(raw: unknown): GameState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('El archivo JSON no contiene un objeto de partida válido.');
  }

  const data = raw as Record<string, unknown>;

  if (typeof data.capituloActual !== 'number' || !Number.isInteger(data.capituloActual) || data.capituloActual < 1) {
    throw new Error('El campo "capituloActual" debe ser un número entero mayor o igual a 1.');
  }

  if (typeof data.resumenHistoria !== 'string' || !data.resumenHistoria.trim()) {
    throw new Error('El campo "resumenHistoria" es obligatorio.');
  }

  if (!Array.isArray(data.historialCapitulos)) {
    throw new Error('El campo "historialCapitulos" debe ser una lista.');
  }

  if (!Array.isArray(data.bitacora)) {
    throw new Error('El campo "bitacora" debe ser una lista.');
  }

  const historialCapitulos: HistorialCapitulo[] = data.historialCapitulos.map((entry, index) => {
    if (!entry || typeof entry !== 'object') {
      throw new Error(`Entrada inválida en historialCapitulos[${index}].`);
    }
    const item = entry as Record<string, unknown>;
    if (
      typeof item.capitulo !== 'number' ||
      typeof item.tema !== 'string' ||
      !isValidBranch(item.rama) ||
      typeof item.fecha !== 'string'
    ) {
      throw new Error(`Estructura incompleta en historialCapitulos[${index}].`);
    }
    return {
      capitulo: item.capitulo,
      tema: item.tema,
      rama: item.rama,
      fecha: item.fecha,
    };
  });

  const bitacora: FichaBitacora[] = data.bitacora.map((entry, index) => {
    if (!entry || typeof entry !== 'object') {
      throw new Error(`Entrada inválida en bitacora[${index}].`);
    }
    const item = entry as Record<string, unknown>;
    if (
      typeof item.nombre !== 'string' ||
      typeof item.expresion !== 'string' ||
      typeof item.explicacion !== 'string' ||
      typeof item.usoCotidiano !== 'string' ||
      !isValidBranch(item.rama) ||
      typeof item.capitulo !== 'number'
    ) {
      throw new Error(`Estructura incompleta en bitacora[${index}].`);
    }
    return {
      id: typeof item.id === 'string' && item.id.trim() ? item.id : generateUuid(),
      tipo: isValidCardType(item.tipo) ? item.tipo : 'Ley/Concepto',
      nombre: item.nombre,
      expresion: item.expresion,
      explicacion: item.explicacion,
      usoCotidiano: item.usoCotidiano,
      rama: item.rama,
      capitulo: item.capitulo,
    };
  });

  const entrenamientosCompletados =
    typeof data.entrenamientosCompletados === 'number' &&
    Number.isInteger(data.entrenamientosCompletados) &&
    data.entrenamientosCompletados >= 0
      ? data.entrenamientosCompletados
      : 0;

  if (
    data.entrenamientosCompletados !== undefined &&
    (typeof data.entrenamientosCompletados !== 'number' ||
      !Number.isInteger(data.entrenamientosCompletados) ||
      data.entrenamientosCompletados < 0)
  ) {
    throw new Error('El campo "entrenamientosCompletados" debe ser un entero mayor o igual a 0.');
  }

  const sanitizedSummary = sanitizeLegacyRoleText(data.resumenHistoria.trim());
  const ultimoCapituloResumen =
    typeof data.ultimoCapituloResumen === 'string' && data.ultimoCapituloResumen.trim()
      ? sanitizeLegacyRoleText(data.ultimoCapituloResumen.trim())
      : sanitizedSummary;

  const { rangoActual } = getRankProgress(historialCapitulos.length, entrenamientosCompletados);

  const ejerciciosPorDisciplina = createEmptyBranchMap();
  const hasExplicitCounts =
    data.ejerciciosPorDisciplina &&
    typeof data.ejerciciosPorDisciplina === 'object' &&
    !Array.isArray(data.ejerciciosPorDisciplina);

  if (hasExplicitCounts) {
    const rawCounts = data.ejerciciosPorDisciplina as Record<string, unknown>;
    for (const branch of VALID_BRANCHES) {
      const val = Number(rawCounts[branch]);
      ejerciciosPorDisciplina[branch] = Number.isFinite(val) && val >= 0 ? Math.floor(val) : 0;
    }
  } else {
    for (const cap of historialCapitulos) {
      ejerciciosPorDisciplina[cap.rama] += 1;
    }
  }

  const xpDisciplinas = createEmptyBranchMap();
  const hasExplicitXp =
    data.xpDisciplinas &&
    typeof data.xpDisciplinas === 'object' &&
    !Array.isArray(data.xpDisciplinas);

  if (hasExplicitXp) {
    const rawXp = data.xpDisciplinas as Record<string, unknown>;
    for (const branch of VALID_BRANCHES) {
      const val = Number(rawXp[branch]);
      xpDisciplinas[branch] = Number.isFinite(val) && val >= 0 ? Math.floor(val) : 0;
    }
  } else {
    const seenPerBranch = createEmptyBranchMap();
    for (const cap of historialCapitulos) {
      xpDisciplinas[cap.rama] += getChapterXpReward(seenPerBranch[cap.rama]);
      seenPerBranch[cap.rama] += 1;
    }
  }

  return {
    capituloActual: data.capituloActual,
    rangoInvestigador: rangoActual,
    resumenHistoria: sanitizedSummary,
    ultimoCapituloResumen,
    entrenamientosCompletados,
    xpDisciplinas,
    ejerciciosPorDisciplina,
    historialCapitulos,
    bitacora,
  };
}

export function loadGameState(): GameState {
  try {
    const raw = localStorage.getItem(STATE_STORAGE_KEY);
    if (!raw) return createInitialGameState();
    const parsed = JSON.parse(raw);
    return validateAndNormalizeGameState(parsed);
  } catch {
    return createInitialGameState();
  }
}

export function saveGameState(state: GameState): void {
  try {
    localStorage.setItem(STATE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function createDefaultRespuestaInteractiva(
  atomosPaleta: string[] = ['C', 'H', 'O', 'N'],
): ActiveMissionSession['respuestaInteractiva'] {
  const firstAtom = atomosPaleta[0] || 'C';
  const secondAtom = atomosPaleta[1] || 'H';
  return {
    opcionSeleccionadaId: '',
    moleculaConstruida: {
      atomoCentral: firstAtom,
      atomoPeriferico: secondAtom,
      cantidadPerifericos: 2,
      tipoEnlace: 'Covalente simple',
      electronesValenciaCentral: 4,
      paresEnlazantes: 2,
      paresLibresCentral: 0,
      paresLibresPerifericos: 0,
      cargaNeta: 0,
    },
    camposFormula: {},
    seccionesDesarrollo: {},
  };
}

export function loadActiveMissionSession(): ActiveMissionSession | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ActiveMissionSession;
    const guia = parsed?.mission?.guiaBriefing;
    if (
      !parsed ||
      !parsed.mission ||
      typeof parsed.mission.tituloMision !== 'string' ||
      !parsed.mission.tituloMision.trim() ||
      !guia ||
      typeof guia.tecnicismo !== 'string' ||
      !guia.tecnicismo.trim() ||
      typeof guia.naturalidad !== 'string' ||
      !guia.naturalidad.trim() ||
      typeof guia.ejemplosVidaReal !== 'string' ||
      !guia.ejemplosVidaReal.trim() ||
      typeof parsed.mission.escenarioProblema !== 'string' ||
      !parsed.mission.escenarioProblema.trim()
    ) {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      return null;
    }

    if (!parsed.mission.ejercicioInteractivo) {
      parsed.mission.ejercicioInteractivo = {
        tipo: 'desarrollo_libre',
        preguntaGuia: 'Analizá el escenario y detallá tu planteo científico completo.',
        opciones: [],
        atomosPaleta: [],
        bloquesFormula: [],
        aspectosDesarrollo: [
          'Principio científico y variables identificadas',
          'Desarrollo, cálculo o mecanismo',
          'Conclusión final con unidades',
        ],
      };
    }

    if (!parsed.respuestaInteractiva) {
      parsed.respuestaInteractiva = createDefaultRespuestaInteractiva(
        parsed.mission.ejercicioInteractivo.atomosPaleta,
      );
    }

    return parsed;
  } catch {
    return null;
  }
}

export function saveActiveMissionSession(session: ActiveMissionSession | null): void {
  try {
    if (!session) {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    } else {
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadActiveTrainingSession(): ActiveTrainingSession | null {
  try {
    const raw = localStorage.getItem(TRAINING_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ActiveTrainingSession;
    if (!parsed || !parsed.mission || !parsed.mission.tituloMision || !parsed.mission.ejercicioInteractivo) {
      localStorage.removeItem(TRAINING_SESSION_STORAGE_KEY);
      return null;
    }
    if (!parsed.respuestaInteractiva) {
      parsed.respuestaInteractiva = createDefaultRespuestaInteractiva(
        parsed.mission.ejercicioInteractivo.atomosPaleta,
      );
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveActiveTrainingSession(session: ActiveTrainingSession | null): void {
  try {
    if (!session) {
      localStorage.removeItem(TRAINING_SESSION_STORAGE_KEY);
    } else {
      localStorage.setItem(TRAINING_SESSION_STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadTutorPlan(): TutorPlan | null {
  try {
    const raw = localStorage.getItem(TUTOR_PLAN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as TutorPlan;
    if (
      !parsed ||
      typeof parsed.diagnosticoGeneral !== 'string' ||
      !Array.isArray(parsed.orientaciones) ||
      parsed.orientaciones.length === 0
    ) {
      localStorage.removeItem(TUTOR_PLAN_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveTutorPlan(plan: TutorPlan | null): void {
  try {
    if (!plan) {
      localStorage.removeItem(TUTOR_PLAN_STORAGE_KEY);
    } else {
      localStorage.setItem(TUTOR_PLAN_STORAGE_KEY, JSON.stringify(plan));
    }
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function exportGameStateToFile(state: GameState): void {
  const payload = JSON.stringify(state, null, 2);
  const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'partida_fcq.json';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
