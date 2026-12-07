/** Semua koordinat dalam YARD. x: sepanjang lapangan (kiri→kanan), y: dari sideline depan (0) ke belakang. */
export type FieldType = "football" | "indoor";

/** Standar hash mark. */
export type HashStandard = "college" | "highschool" | "nfl";

export interface Point {
  x: number;
  y: number;
}

export interface Performer {
  id: string;
  label: string;
  instrument?: string;
  color: string;
}

export type Positions = Record<string, Point>;

export interface DrillSet {
  id: string;
  name: string;
  startCount: number;
  durationCounts: number;
  positions: Positions;
}

export interface TimeSignature {
  beats: number;
  unit: number;
}

/** Perubahan tempo (dan opsional time signature) mulai count tertentu. Tempo di count 0 = Show.tempo / Show.timeSignature. */
export interface TempoChange {
  count: number;
  bpm: number;
  timeSignature?: TimeSignature;
}

export interface RehearsalMark {
  id: string;
  name: string;
  count: number;
}

/** Referensi file audio. Path disimpan relatif terhadap file .drill bila bisa; absolutePath hanya petunjuk cadangan. */
export interface AudioRef {
  fileName: string;
  relativePath: string | null;
  absolutePath: string | null;
  /** Detik audio yang jatuh di count 0 (positif = audio mulai lebih awal dari count 0). */
  offsetSeconds: number;
}

export interface ValidationSettings {
  /** Jarak minimum antar performer pada tiap count, yard. */
  minDistanceYards: number;
  /** Step lebih besar dari "N to 5" dengan N di bawah nilai ini ditandai (6 → "6-to-5" masih boleh). */
  minStepsToFive: number;
  checkBounds: boolean;
}

export const DEFAULT_VALIDATION: ValidationSettings = { minDistanceYards: 1, minStepsToFive: 6, checkBounds: true };

export interface Show {
  name: string;
  tempo: number;
  timeSignature: TimeSignature;
  /** Perubahan tempo setelah count 0, urut menurut count. */
  tempoMap: TempoChange[];
  rehearsalMarks: RehearsalMark[];
  fieldType: FieldType;
  hashStandard: HashStandard;
  performers: Performer[];
  sets: DrillSet[];
  audio: AudioRef | null;
  validation: ValidationSettings;
}

export const CURRENT_VERSION = 2;

/** Isi file .drill di disk. */
export interface DrillFile {
  version: number;
  show: Show;
}
