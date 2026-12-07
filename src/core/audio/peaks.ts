/** Resolusi puncak yang disimpan per file (kolom per detik audio). Cukup untuk zoom sampai ~beberapa detik per layar. */
export const PEAKS_PER_SECOND = 400;

/**
 * Downsample sampel (satu atau lebih kanal) ke `binCount` pasang [min,max] bergantian: hasil panjang binCount*2.
 * Kanal digabung (min dan max dari semua kanal). Input kosong → semua 0 (diam). Bila input lebih pendek dari binCount,
 * tiap bin memakai satu sampel terdekat sehingga tidak ada lubang.
 */
export function downsamplePeaks(channels: readonly ArrayLike<number>[], binCount: number): Float32Array {
  const bins = Math.max(0, Math.floor(binCount));
  const out = new Float32Array(bins * 2);
  const len = channels.reduce((m, c) => Math.max(m, c.length), 0);
  if (bins === 0 || len === 0) return out;
  for (let b = 0; b < bins; b++) {
    let start = Math.floor((b * len) / bins);
    let end = Math.floor(((b + 1) * len) / bins);
    if (end <= start) {
      // input lebih pendek dari jumlah bin: pakai satu sampel terdekat
      start = Math.min(len - 1, start);
      end = start + 1;
    }
    let mn = Infinity;
    let mx = -Infinity;
    for (const ch of channels) {
      const e = Math.min(end, ch.length);
      for (let i = start; i < e; i++) {
        const v = ch[i];
        if (v < mn) mn = v;
        if (v > mx) mx = v;
      }
    }
    if (mn === Infinity) {
      mn = 0;
      mx = 0;
    }
    out[b * 2] = mn;
    out[b * 2 + 1] = mx;
  }
  return out;
}

/** Jumlah bin untuk durasi tertentu (minimal 1 bila ada sampel). */
export const binCountFor = (durationSeconds: number, perSecond = PEAKS_PER_SECOND): number =>
  durationSeconds > 0 ? Math.max(1, Math.ceil(durationSeconds * perSecond)) : 0;

/** Hitung puncak track dari kanal hasil decode. */
export function computeTrackPeaks(channels: readonly ArrayLike<number>[], durationSeconds: number, perSecond = PEAKS_PER_SECOND): Float32Array {
  return downsamplePeaks(channels, binCountFor(durationSeconds, perSecond));
}

/**
 * Min/max puncak pada rentang waktu audio [t0, t1). Di luar audio → null (kolom kosong).
 * Selalu mencakup minimal satu bin walau rentang lebih sempit dari satu bin.
 */
export function peaksInRange(peaks: Float32Array, perSecond: number, t0: number, t1: number): [number, number] | null {
  const bins = peaks.length >> 1;
  if (bins === 0) return null;
  const lo = Math.floor(t0 * perSecond);
  const hi = Math.max(lo + 1, Math.ceil(t1 * perSecond));
  if (hi <= 0 || lo >= bins) return null;
  let mn = Infinity;
  let mx = -Infinity;
  for (let i = Math.max(0, lo); i < Math.min(bins, hi); i++) {
    if (peaks[i * 2] < mn) mn = peaks[i * 2];
    if (peaks[i * 2 + 1] > mx) mx = peaks[i * 2 + 1];
  }
  return mn === Infinity ? null : [mn, mx];
}
