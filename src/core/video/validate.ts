import type { Show } from "../model";
import { AUDIO_BITRATE, defaultVideoBitrate, type Resolution } from "./presets";
import { MSG, VideoExportError } from "./errors";
import type { VideoFramePlan } from "./framePlan";

/** Batas hasil MP4 di memori (ArrayBufferTarget). ~1 GiB = sekitar 2 jam video 1080p pada bitrate default. */
export const MAX_IN_MEMORY_BYTES = 1024 * 1024 * 1024;

export function estimateOutputBytes(durationSeconds: number, resolution: Resolution, withAudio: boolean): number {
  const bps = defaultVideoBitrate(resolution) + (withAudio ? AUDIO_BITRATE : 0);
  return Math.ceil((durationSeconds * bps) / 8);
}

/** Pemeriksaan sebelum mulai; mengembalikan error pertama atau null. */
export function validateVideoJob(show: Show, plan: VideoFramePlan, resolution: Resolution, withAudio: boolean): VideoExportError | null {
  if (show.sets.length === 0 || plan.frameCount === 0) return new VideoExportError("empty-show", MSG.emptyShow);
  if (show.performers.length === 0) return new VideoExportError("empty-show", MSG.noPerformers);
  if (!(plan.durationSeconds > 0)) return new VideoExportError("empty-show", MSG.zeroDuration);
  const bytes = estimateOutputBytes(plan.durationSeconds, resolution, withAudio);
  if (bytes > MAX_IN_MEMORY_BYTES)
    return new VideoExportError("too-large", `Perkiraan ukuran video ${(bytes / 1048576).toFixed(0)} MB melebihi batas memori ${MAX_IN_MEMORY_BYTES / 1048576} MB. Pilih 720p atau persingkat show.`);
  return null;
}
