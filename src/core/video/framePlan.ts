import type { FramePlan, TempoMap } from "../contracts";
import type { Show } from "../model";
import { showEndCount } from "../playback";
import { createTempoMap } from "../tempo";
import { DEFAULT_FPS } from "./options";

export interface VideoFramePlan extends FramePlan {
  fps: number;
  /** Durasi show (detik) = countToSeconds(showEndCount). */
  durationSeconds: number;
  /** Count akhir show. */
  endCount: number;
}

const EPS = 1e-6;

/**
 * Jumlah frame: frame i berada pada i/fps, dan frame TERAKHIR harus berada pada atau sesudah akhir show
 * agar posisi akhir (set terakhir) tampil. Maka N = ceil(durasi*fps) + 1 (durasi 10 dtk @30 fps = 301 frame,
 * 10.01 dtk = 302 frame). Frame di luar akhir show di-clamp ke posisi akhir. Show tanpa set = 0 frame;
 * durasi 0 (satu set tanpa durasi) = 1 frame.
 */
export function frameCountFor(durationSeconds: number, fps: number, hasSets = true): number {
  if (!hasSets || !Number.isFinite(durationSeconds)) return 0;
  return Math.ceil(Math.max(0, durationSeconds) * fps - EPS) + 1;
}

export function createFramePlan(show: Show, fps: number = DEFAULT_FPS, tempo: TempoMap = createTempoMap(show)): VideoFramePlan {
  const endCount = showEndCount(show);
  const durationSeconds = show.sets.length ? tempo.countToSeconds(endCount) : 0;
  return {
    fps,
    endCount,
    durationSeconds,
    frameCount: frameCountFor(durationSeconds, fps, show.sets.length > 0),
    timeOfFrame: (i) => i / fps,
  };
}

/** Timestamp frame dalam mikrodetik (bulat, monoton). */
export const frameTimestampUs = (i: number, fps: number): number => Math.round((i * 1_000_000) / fps);
export const frameDurationUs = (i: number, fps: number): number => frameTimestampUs(i + 1, fps) - frameTimestampUs(i, fps);
