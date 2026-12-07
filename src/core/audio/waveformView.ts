import type { TempoMap } from "../contracts";
import { peaksInRange } from "./peaks";
import { countToAudioSeconds } from "./time";

/** Viewport waveform: sumbu x = count (0-based internal, D15), skala linear count per piksel. */
export interface WaveView {
  startCount: number;
  countsPerPixel: number;
}

export const MIN_COUNTS_PER_PIXEL = 0.005;

export const countToX = (v: WaveView, count: number): number => (count - v.startCount) / v.countsPerPixel;
export const xToCount = (v: WaveView, x: number): number => v.startCount + x * v.countsPerPixel;
export const visibleEndCount = (v: WaveView, widthPx: number): number => xToCount(v, widthPx);

/** Seluruh pertunjukan muat di lebar `widthPx`. */
export function fitView(totalCounts: number, widthPx: number): WaveView {
  const w = Math.max(1, widthPx);
  return { startCount: 0, countsPerPixel: Math.max(MIN_COUNTS_PER_PIXEL, Math.max(1, totalCounts) / w) };
}

function clampView(v: WaveView, totalCounts: number, widthPx: number): WaveView {
  const maxCpp = Math.max(MIN_COUNTS_PER_PIXEL, Math.max(1, totalCounts) / Math.max(1, widthPx));
  const cpp = Math.min(maxCpp, Math.max(MIN_COUNTS_PER_PIXEL, v.countsPerPixel));
  const span = cpp * widthPx;
  const maxStart = Math.max(0, totalCounts - span);
  return { startCount: Math.min(maxStart, Math.max(0, v.startCount)), countsPerPixel: cpp };
}

/** Zoom dengan faktor (>1 zoom-in) yang mempertahankan count di bawah `anchorX`. */
export function zoomAt(v: WaveView, anchorX: number, factor: number, totalCounts: number, widthPx: number): WaveView {
  if (!(factor > 0) || !Number.isFinite(factor)) return v;
  const anchorCount = xToCount(v, anchorX);
  const cpp = v.countsPerPixel / factor;
  return clampView({ startCount: anchorCount - anchorX * cpp, countsPerPixel: cpp }, totalCounts, widthPx);
}

export function panBy(v: WaveView, deltaPx: number, totalCounts: number, widthPx: number): WaveView {
  return clampView({ ...v, startCount: v.startCount + deltaPx * v.countsPerPixel }, totalCounts, widthPx);
}

/** Bila playhead keluar viewport, geser satu "halaman" agar playhead di 10% kiri. Selain itu view tidak berubah. */
export function followPlayhead(v: WaveView, count: number, totalCounts: number, widthPx: number): WaveView {
  const end = visibleEndCount(v, widthPx);
  if (count >= v.startCount && count <= end) return v;
  return clampView({ ...v, startCount: count - widthPx * 0.1 * v.countsPerPixel }, totalCounts, widthPx);
}

/** Jarak antar tick count (1,2,4,8,... musikal, minimal 1) agar jarak piksel >= minPx. */
export function tickStep(v: WaveView, minPx: number): number {
  const raw = minPx * v.countsPerPixel;
  let step = 1;
  while (step < raw) step *= 2;
  return step;
}

/**
 * Min/max puncak per kolom piksel: hasil Float32Array panjang widthPx*2 (min,max); NaN = tidak ada audio di kolom itu.
 * Pemetaan kolom -> count (linear) -> detik musik (TempoMap, tempo berubah ikut) -> detik audio (+ offset).
 */
export function waveformColumns(
  peaks: Float32Array,
  peaksPerSecond: number,
  tempo: TempoMap,
  offsetSeconds: number,
  view: WaveView,
  widthPx: number,
): Float32Array {
  const w = Math.max(0, Math.floor(widthPx));
  const out = new Float32Array(w * 2).fill(NaN);
  let t0 = countToAudioSeconds(tempo, xToCount(view, 0), offsetSeconds);
  for (let x = 0; x < w; x++) {
    const t1 = countToAudioSeconds(tempo, xToCount(view, x + 1), offsetSeconds);
    const r = peaksInRange(peaks, peaksPerSecond, t0, t1);
    if (r) {
      out[x * 2] = r[0];
      out[x * 2 + 1] = r[1];
    }
    t0 = t1;
  }
  return out;
}
