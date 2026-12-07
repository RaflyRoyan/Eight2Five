/** Bobot progres: frame+audio sampai 97%, sisanya flush encoder + finalisasi muxer. */
export const RENDER_PROGRESS_WEIGHT = 0.97;

export function renderProgress(framesDone: number, frameCount: number): number {
  if (frameCount <= 0) return 0;
  return Math.min(RENDER_PROGRESS_WEIGHT, Math.max(0, framesDone / frameCount) * RENDER_PROGRESS_WEIGHT);
}

/**
 * Perkiraan sisa detik dari laju render. null bila terlalu dini (progres < 2% atau < 0.5 dtk berlalu)
 * agar angka awal tidak liar. `progress` 0..1 dari renderProgress/1.
 */
export function estimateEta(elapsedSeconds: number, progress: number): number | null {
  if (!(progress >= 0.02) || !(elapsedSeconds >= 0.5)) return null;
  if (progress >= 1) return 0;
  return (elapsedSeconds / progress) * (1 - progress);
}
