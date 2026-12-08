export type RamaCientifica = 'Química' | 'Física' | 'Biología';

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
  resumenHistoria: string;
  historialCapitulos: HistorialCapitulo[];
  bitacora: FichaBitacora[];
}

export interface GeneratedMission {
  capitulo: number;
  rama: RamaCientifica;
  tema: string;
  apunte: string;
  tituloMision: string;
  briefingTecnico: string;
  escenarioProblema: string;
  solucionReferencia: string;
}

export interface EvaluationAttemptFeedback {
  esCorrecto: boolean;
  narrativaResultado: string;
  pistaSocratica: string;
  nuevoResumenHistoria: string;
  nuevasFichas: FichaBitacora[];
}

export interface ActiveMissionSession {
  mission: GeneratedMission;
  intentoUsuario: string;
  lastFeedback: EvaluationAttemptFeedback | null;
  completedChapter: boolean;
}

export type AppView = 'mision' | 'bitacora' | 'historial';
