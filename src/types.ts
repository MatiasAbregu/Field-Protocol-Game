export type RamaCientifica = 'Química' | 'Física' | 'Biología' | 'Matemáticas';

export type TipoBitacora = 'Fórmula' | 'Molécula' | 'Elemento' | 'Ley/Concepto';

export interface HistorialCapitulo {
  capitulo: number;
  tema: string;
  rama: RamaCientifica;
  fecha: string;
}

export interface FichaBitacora {
  id: string;
  tipo: TipoBitacora;
  nombre: string;
  expresion: string;
  explicacion: string;
  usoCotidiano: string;
  rama: RamaCientifica;
  capitulo: number;
}

export interface GameState {
  capituloActual: number;
  rangoInvestigador: string;
  resumenHistoria: string;
  ultimoCapituloResumen: string;
  entrenamientosCompletados: number;
  xpDisciplinas: Record<RamaCientifica, number>;
  ejerciciosPorDisciplina: Record<RamaCientifica, number>;
  historialCapitulos: HistorialCapitulo[];
  bitacora: FichaBitacora[];
}

export interface MiniAyudaInicial {
  preguntasDisparadoras: string[];
  consejoSutil: string;
}

export interface GuiaBriefing {
  tecnicismo: string;
  naturalidad: string;
  ejemplosVidaReal: string;
}

export type TipoEjercicio =
  | 'opcion_multiple'
  | 'constructor_molecular'
  | 'armado_formula'
  | 'desarrollo_libre';

export interface OpcionMultipleItem {
  id: string;
  texto: string;
}

export interface BloqueFormulaItem {
  id: string;
  etiqueta: string;
  unidadSugerida: string;
  fichasDisponibles: string[];
}

export interface EjercicioInteractivo {
  tipo: TipoEjercicio;
  preguntaGuia: string;
  opciones: OpcionMultipleItem[];
  atomosPaleta: string[];
  bloquesFormula: BloqueFormulaItem[];
  aspectosDesarrollo: string[];
}

export interface MolecularBuilderState {
  atomoCentral: string;
  atomoPeriferico: string;
  cantidadPerifericos: number;
  tipoEnlace:
    | 'Covalente simple'
    | 'Covalente doble'
    | 'Covalente triple'
    | 'Covalente dativo (coordinado)'
    | 'Iónico';
  electronesValenciaCentral: number;
  paresEnlazantes: number;
  paresLibresCentral: number;
  paresLibresPerifericos: number;
  cargaNeta: number;
}

export interface RespuestaInteractiva {
  opcionSeleccionadaId: string;
  moleculaConstruida: MolecularBuilderState;
  camposFormula: Record<string, string>;
  seccionesDesarrollo: Record<string, string>;
}

export interface GeneratedMission {
  capitulo: number;
  rama: RamaCientifica;
  tema: string;
  tituloMision: string;
  guiaBriefing: GuiaBriefing;
  escenarioProblema: string;
  solucionReferencia: string;
  ejercicioInteractivo: EjercicioInteractivo;
  miniAyudaInicial?: MiniAyudaInicial;
  consejoPractico?: string;
}

export interface EvaluationAttemptFeedback {
  esCorrecto: boolean;
  narrativaResultado: string;
  pistaSocratica: string;
  nuevoResumenHistoria: string;
  resumenUltimoCapitulo: string;
  nuevasFichas: FichaBitacora[];
}

export interface ActiveMissionSession {
  mission: GeneratedMission;
  intentoUsuario: string;
  respuestaInteractiva: RespuestaInteractiva;
  lastFeedback: EvaluationAttemptFeedback | null;
  completedChapter: boolean;
}

export type TrainingSourceKind = 'ficha' | 'capitulo' | 'basicos';

export interface ActiveTrainingSession {
  sourceKind: TrainingSourceKind;
  sourceLabel: string;
  mission: GeneratedMission;
  intentoUsuario: string;
  respuestaInteractiva: RespuestaInteractiva;
  lastFeedback: EvaluationAttemptFeedback | null;
  completedTraining: boolean;
}

export type AppView = 'mision' | 'entrenamiento' | 'tutor' | 'bitacora' | 'historial';

export interface TutorQuote {
  texto: string;
  autor: string;
  disciplina: string;
}

export interface TutorDisciplineAdvice {
  rama: RamaCientifica;
  temaSugerido: string;
  consejoRuta: string;
  porQueAhora: string;
}

export interface TutorPlan {
  diagnosticoGeneral: string;
  fraseMotivacional: TutorQuote;
  orientaciones: TutorDisciplineAdvice[];
  generadoEnCapitulo: number;
  actualizadoEl: string;
}

export interface DesktopUpdateStatus {
  state:
    | 'idle'
    | 'checking'
    | 'available'
    | 'not-available'
    | 'downloading'
    | 'downloaded'
    | 'error';
  version?: string;
  percent?: number;
  message?: string;
}

export interface DesktopUpdaterBridge {
  getAppVersion: () => Promise<string>;
  checkForUpdates: () => Promise<void>;
  downloadUpdate: () => Promise<void>;
  installUpdate: () => Promise<void>;
  openConfigFolder: () => Promise<void>;
  onUpdateStatus: (callback: (status: DesktopUpdateStatus) => void) => () => void;
}

declare global {
  interface Window {
    desktopUpdater?: DesktopUpdaterBridge;
  }
}


