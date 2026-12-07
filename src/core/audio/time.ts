import type { TempoMap } from "../contracts";

/**
 * Waktu audio <-> count. `offsetSeconds` = detik audio yang jatuh di count 0
 * (positif = audio mulai lebih awal dari count 0, jadi count 0 jatuh di tengah audio).
 * audioTime = detikMusik(count) + offset. Hasil bisa negatif (sebelum audio mulai) atau melebihi durasi.
 */
export function countToAudioSeconds(tempo: TempoMap, count: number, offsetSeconds: number): number {
  return tempo.countToSeconds(count) + offsetSeconds;
}

export function audioSecondsToCount(tempo: TempoMap, audioSeconds: number, offsetSeconds: number): number {
  return tempo.secondsToCount(audioSeconds - offsetSeconds);
}

/** Apakah audio terdengar pada waktu audio ini (0 <= t < durasi). */
export const isAudibleAt = (audioSeconds: number, durationSeconds: number): boolean => audioSeconds >= 0 && audioSeconds < durationSeconds;
