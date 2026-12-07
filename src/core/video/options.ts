import type { VideoExportOptions } from "../contracts";
import type { Show } from "../model";

/** Perluasan lokal kontrak `VideoExportOptions` (contracts.ts tidak diedit oleh Paket F). */
export interface VideoJobOptions extends VideoExportOptions {
  /** Campurkan audio Show.audio (diabaikan bila Show tidak punya audio). */
  includeAudio: boolean;
  /** Tampilkan nama set di header. `showCounts` mengatur nomor count dan birama/ketukan. */
  showSetName: boolean;
}

export const DEFAULT_FPS = 30 as const;

export function defaultVideoOptions(show: Pick<Show, "audio">): VideoJobOptions {
  return {
    resolution: "720p",
    fps: DEFAULT_FPS,
    showLabels: true,
    showCounts: true,
    showGrid: false,
    showSetName: true,
    includeAudio: show.audio !== null,
    audioOffsetSeconds: show.audio?.offsetSeconds ?? 0,
  };
}
