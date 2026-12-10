/**
 * Kontrak antar paket kerja (Fase 0). HANYA tipe — tanpa implementasi.
 * Paket yang mengimplementasikan: A playback/tempo, B audio, C shapes, D validation, E export-data, F video.
 * Mengubah file ini = mengubah kontrak: lakukan lewat commit tersendiri ke main dan beri tahu paket lain.
 */
import type { AudioRef, DrillSet, HashStandard, Point, Positions, Show, TimeSignature, ValidationSettings } from "./model";
import type { Notation } from "./notation";

// ---------- Paket A: playback & tempo ----------

/** Posisi semua performer pada count absolut (bisa pecahan). Fungsi murni; dipakai playback, validasi, export. */
export type PositionAt = (show: Show, count: number) => Positions;

export interface TempoMap {
  bpmAt(count: number): number;
  timeSignatureAt(count: number): TimeSignature;
  /** Detik sejak count 0. Monoton naik; akurat untuk tempo berubah. */
  countToSeconds(count: number): number;
  /** Kebalikan countToSeconds. */
  secondsToCount(seconds: number): number;
}
export type TempoMapFactory = (show: Show) => TempoMap;

/** Sumber waktu untuk clock playback. Default: performance.now; Paket B menyediakan versi AudioContext. */
export interface ClockSource {
  /** Detik monoton. */
  nowSeconds(): number;
}

export type PlaybackStatus = "stopped" | "playing" | "paused";

// ---------- Paket B: audio ----------

export interface AudioTrack {
  ref: AudioRef;
  durationSeconds: number;
  sampleRate: number;
  /** Puncak waveform ter-downsample [min,max] bergantian; null sampai dihitung. */
  peaks: Float32Array | null;
}

/** Hasil mencari file audio saat membuka .e2f. */
export type AudioResolveResult = { status: "found"; path: string } | { status: "missing"; ref: AudioRef };

// ---------- Paket C: bentuk & operasi ----------

/** Operasi bentuk murni. `params.ids` menentukan urutan performer (urutan seleksi). Mengembalikan peta posisi baru (tidak memutasi masukan). */
export type ShapeOperation<P extends { ids: string[] }> = (positions: Positions, params: P) => Positions;

export interface SnapOptions {
  stepGrid: boolean;
  yardLines: boolean;
  hash: boolean;
  hashStandard: HashStandard;
}

// ---------- Paket D: validasi ----------

export type ValidationKind = "collision" | "step-too-large" | "out-of-bounds" | "path-cross";

export interface ValidationIssue {
  id: string;
  kind: ValidationKind;
  /** Set asal transisi (set yang sedang bergerak keluar). */
  setId: string;
  setIndex: number;
  /** Count absolut tempat masalah terjadi (untuk lompat/sorot). */
  count: number;
  performerIds: string[];
  message: string;
  /** Titik untuk disorot di kanvas (yard). */
  at: Point[];
}

export type Validator = (show: Show, settings: ValidationSettings) => ValidationIssue[];

// ---------- Paket E: export PDF ----------

export interface DotBookRow {
  performerId: string;
  performerLabel: string;
  setId: string;
  setName: string;
  setIndex: number;
  /** Count pertama dan terakhir set (startCount+1 … startCount+durationCounts). */
  startCount: number;
  durationCounts: number;
  coordinates: Point;
  notation: Notation;
  /** Berapa langkah per 5 yard menuju set ini dari set sebelumnya; null jika tidak bergerak / set pertama. */
  stepsToFive: number | null;
  /** Arah gerak, mis. "toward Side 2 / back" ; null jika tidak bergerak. */
  direction: string | null;
  /** Nomor checkpoint (1-based) bila baris ini titik singgah di jalur menuju set ini, bukan set itu sendiri. */
  checkpoint?: number;
}

export type ExportKind = "drill-chart" | "dot-book" | "binder" | "production-sheet";
export type PaperSize = "A4" | "Letter";

export interface ExportOptions {
  kind: ExportKind;
  paper: PaperSize;
  /** Indeks set inklusif [dari, sampai]; undefined = semua. */
  setRange?: [number, number];
  /** undefined = semua performer. */
  performerIds?: string[];
  showGhost: boolean;
  stepPrecision: 0.5 | 1;
  /** Gambar grid 8-to-5 di drill chart. Default (undefined) = tanpa grid. */
  showGrid?: boolean;
}

// ---------- Paket F: export video ----------

export interface VideoExportOptions {
  resolution: "720p" | "1080p";
  fps: 30;
  showLabels: boolean;
  showCounts: boolean;
  /** Gambar grid 8-to-5 di atas lapangan. Default (undefined) = tanpa grid. */
  showGrid?: boolean;
  /** Detik audio di count 0 (diambil dari AudioRef.offsetSeconds kecuali dioverride). */
  audioOffsetSeconds: number;
}

export interface FramePlan {
  frameCount: number;
  /** Waktu (detik) tiap frame; frame i pada i / fps. */
  timeOfFrame(i: number): number;
}

/** Bantu pengetikan: hasil perhitungan satu set untuk export/validasi. */
export type SetPair = { from: DrillSet; to: DrillSet; fromIndex: number };
