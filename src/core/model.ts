/** Semua koordinat dalam YARD. x: sepanjang lapangan (kiri→kanan), y: dari sideline depan (0) ke belakang. */
export type FieldType = "football" | "indoor";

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

export interface Show {
  name: string;
  tempo: number;
  timeSignature: TimeSignature;
  fieldType: FieldType;
  performers: Performer[];
  sets: DrillSet[];
}

export const CURRENT_VERSION = 1;

/** Isi file .drill di disk. */
export interface DrillFile {
  version: number;
  show: Show;
}
