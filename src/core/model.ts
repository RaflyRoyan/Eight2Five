/** Semua koordinat dalam YARD. x: sepanjang lapangan (kiri→kanan), y: dari sideline depan (0) ke belakang. */
/** Jenis lapangan. "custom" = persegi panjang bebas tanpa garis yard/hash football. */
export type FieldType = "football" | "indoor" | "custom";

/** Satuan input/tampilan panjang. Penyimpanan selalu yard. */
export type LengthUnit = "yard" | "meter";

/** Area tim: persegi panjang (yard, dari pojok kiri-depan lapangan) yang dipakai tim. Batas "keluar lapangan" mengacu ke sini. */
export interface TeamArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Garis panduan vertikal: A di tengah, lalu B, C, ... berpasangan kiri dan kanan. */
export interface GuideSettings {
  /** Jumlah garis di tiap sisi A (0..25). */
  count: number;
  /** Jarak antar garis, yard. */
  spacing: number;
}

/** Konfigurasi lapangan satu show (v3). Semua ukuran dalam yard. */
export interface FieldConfig {
  kind: FieldType;
  width: number;
  height: number;
  /** Satuan untuk mengisi/menampilkan ukuran di UI. */
  unit: LengthUnit;
  teamArea: TeamArea | null;
  guides: GuideSettings | null;
}

/** Properti panggung (v3): objek yang bisa berpindah antar set. */
/** Persegi panjang, persegi (height = width), atau lingkaran (width = diameter). */
export type PropShape = "rect" | "square" | "circle";

export interface Prop {
  id: string;
  label: string;
  shape: PropShape;
  /** Yard. Persegi dan lingkaran: height mengikuti width. */
  width: number;
  height: number;
  color: string;
}

export interface PropPlacement {
  x: number;
  y: number;
  /** Derajat, berlawanan jarum jam. */
  rotation: number;
}

/** Standar hash mark. */
export type HashStandard = "college" | "highschool" | "nfl";

export interface Point {
  x: number;
  y: number;
}

export interface Performer {
  id: string;
  /** Kode singkat di kanvas/chart (mis. "A1"). */
  label: string;
  /** Nama orang (v4). */
  name?: string;
  instrument?: string;
  color: string;
  /** Grup (v4); satu grup per performer (D38). */
  groupId?: string;
}

/** Bentuk titik performer di kanvas, PDF, video, dan viewer (v5; ditentukan per grup). */
export type PerformerShape = "circle" | "square" | "triangle" | "diamond" | "cross";

/** Grup performer (Brass, Guard, ...); v4. */
export interface PerformerGroup {
  id: string;
  name: string;
  color: string;
  /** Bentuk titik anggota grup (v5). Kosong = lingkaran. */
  shape?: PerformerShape;
}

export type Positions = Record<string, Point>;

export type SketchKind = "line" | "free" | "circle";

/** Garis bantu per set (v4): digambar dulu, performer diisi belakangan. line/circle = 2 titik (circle: pusat, titik tepi); free = jalur. */
export interface Sketch {
  id: string;
  kind: SketchKind;
  points: Point[];
}

export interface DrillSet {
  id: string;
  name: string;
  startCount: number;
  durationCounts: number;
  positions: Positions;
  /** Posisi properti pada set ini (v3). Kosong/tidak ada = properti tidak ditaruh di set ini. */
  propPlacements?: Record<string, PropPlacement>;
  /** Catatan set (v4). */
  notes?: string;
  /** Sketsa (garis bantu) pada set ini (v4). */
  sketches?: Sketch[];
  /** Checkpoint per performer pada transisi set ini → set berikutnya (v6). Tanpa checkpoint = jalur lurus. */
  checkpoints?: Record<string, Checkpoint[]>;
}

/** Titik singgah performer pada transisi set ini ke set berikutnya (v6). `count` = hitungan dari awal set ini. */
export interface Checkpoint {
  id: string;
  x: number;
  y: number;
  count: number;
  /** "from"/"to": titik tahan di posisi awal/tujuan (performer diam). Koordinat x,y diabaikan, mengikuti posisi set. */
  hold?: "from" | "to";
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

/** Referensi file audio. Path disimpan relatif terhadap file .e2f bila bisa; absolutePath hanya petunjuk cadangan. */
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
  field: FieldConfig;
  hashStandard: HashStandard;
  performers: Performer[];
  /** Grup performer (v4). */
  groups: PerformerGroup[];
  /** Properti panggung (v3). */
  props: Prop[];
  sets: DrillSet[];
  audio: AudioRef | null;
  validation: ValidationSettings;
}

export const CURRENT_VERSION = 6;

/** Isi file .e2f di disk. */
export interface DrillFile {
  version: number;
  show: Show;
}
