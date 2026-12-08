import type {
  ActiveMissionSession,
  FichaBitacora,
  GameState,
  HistorialCapitulo,
  RamaCientifica,
  TipoBitacora,
} from '../types.ts';

const STATE_STORAGE_KEY = 'fcq_field_protocol_state_v1';
const SESSION_STORAGE_KEY = 'fcq_field_protocol_active_session_v1';

export const INITIAL_STORY_SUMMARY =
  'Sos un perito e investigador científico asignado a una estación de campo aislada en las Sierras de Córdoba. Debés resolver crisis ambientales, técnicas y médicas usando únicamente rigor científico, materias primas y tu propio razonamiento.';

export function createInitialGameState(): GameState {
  return {
    capituloActual: 1,
    resumenHistoria: INITIAL_STORY_SUMMARY,
    historialCapitulos: [],
    bitacora: [],
  };
}

const VALID_BRANCHES: RamaCientifica[] = ['Química', 'Física', 'Biología'];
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

  return {
    capituloActual: data.capituloActual,
    resumenHistoria: data.resumenHistoria.trim(),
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

export function loadActiveMissionSession(): ActiveMissionSession | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ActiveMissionSession;
    if (!parsed || !parsed.mission || typeof parsed.mission.tituloMision !== 'string') {
      return null;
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
