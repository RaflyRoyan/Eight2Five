import type { RehearsalMark, TempoChange, TimeSignature } from "../model";

/** Satu birama partitur. Semua panjang dalam not seperempat (quarter) supaya independen dari time signature. */
export interface ScoreMeasure {
  /** Nomor birama di partitur (teks asli). */
  label: string;
  /** Panjang efektif (quarter). */
  quarters: number;
  /** Time signature yang berlaku di birama ini. */
  ts: TimeSignature;
  /** Birama anakrusis (pickup) di awal lagu. */
  pickup?: boolean;
  /** Tempo (quarter per menit) dan posisinya dari awal birama (quarter). */
  tempos: { offsetQ: number; quarterBpm: number }[];
  marks: { offsetQ: number; name: string }[];
  repeatStart?: boolean;
  /** Total pemutaran bila birama ini menutup repeat (default 2). */
  repeatEnd?: number;
  /** Nomor volta (1, 2, ...) bila birama berada di dalam ending. */
  endings?: number[];
}

export type ScoreFormat = "musicxml" | "musescore" | "pdf";

export interface ParsedScore {
  format: ScoreFormat;
  title?: string;
  measures: ScoreMeasure[];
  warnings: string[];
}

export interface ScoreTiming {
  /** Tempo awal, count per menit (satu count = satu ketukan time signature). */
  tempo: number;
  timeSignature: TimeSignature;
  tempoMap: TempoChange[];
  /** count internal 0-based. */
  rehearsalMarks: Pick<RehearsalMark, "name" | "count">[];
  totalCounts: number;
  bars: number;
  /** Ketukan anakrusis sebelum birama 1 (tidak mengubah count 0). */
  pickupCounts: number;
  /** true bila hanya tempo/birama awal yang terbaca (mis. dari PDF), bukan struktur lengkap. */
  partial: boolean;
  warnings: string[];
}
