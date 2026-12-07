import type { Show } from "../../core/model";
import { safeFileName } from "../../platform/exportFiles";
import { pickMp4SavePath, writeVideoFile } from "../../platform/videoFiles";
import { useExport } from "../../store/slots/export";
import {
  classifyUnknown,
  classifyWriteError,
  createFramePlan,
  defaultVideoBitrate,
  estimateEta,
  MSG,
  resolutionSize,
  validateVideoJob,
  VideoExportError,
  type AudioSourceData,
  type VideoJobOptions,
} from "../../core/video";
import { loadShowAudio } from "./audioSource";
import { runVideoPipeline } from "./pipeline";
import type { PipelineDeps } from "./ports";
import { probeVideoSupport, type VideoSupportReport } from "./probe";
import { createDomCanvas, createFrameRenderer } from "./renderFrame";
import { createRealPipelineDeps } from "./webcodecs";

export type VideoOutcome =
  | { status: "saved"; path: string; frames: number; bytes: number; withAudio: boolean }
  | { status: "cancelled" }
  | { status: "error"; code: VideoExportError["code"]; message: string; canRetryWithoutAudio: boolean };

/** Dependensi yang bisa diganti test. */
export interface RunDeps {
  probe(): Promise<VideoSupportReport>;
  pickSavePath(defaultName: string): Promise<string | null>;
  writeFile(path: string, bytes: Uint8Array): Promise<void>;
  loadAudio(show: Show): Promise<AudioSourceData>;
  createPipelineDeps(parts: Pick<PipelineDeps, "createRenderer" | "isCancelled" | "onProgress">): PipelineDeps;
  now(): number;
}

export const defaultRunDeps: RunDeps = {
  probe: () => probeVideoSupport(),
  pickSavePath: pickMp4SavePath,
  writeFile: writeVideoFile,
  loadAudio: (show) => loadShowAudio(show),
  createPipelineDeps: createRealPipelineDeps,
  now: () => performance.now(),
};

export const defaultVideoName = (show: Show): string => `${safeFileName(show.name, "show")}.mp4`;

/** Pastikan WebCodecs + codec didukung; kembalikan string codec video, atau lempar VideoExportError. */
export function requireSupport(report: VideoSupportReport, resolution: VideoJobOptions["resolution"], wantAudio: boolean): string {
  if (!report.webCodecs) throw new VideoExportError("webcodecs-unsupported", MSG.noWebCodecs);
  const v = report.video[resolution];
  if (!v.supported || !v.codec) throw new VideoExportError("codec-unsupported", MSG.noCodec(resolution));
  if (wantAudio && !report.audio.aac) throw new VideoExportError("audio-codec-unsupported", MSG.noAudioCodec);
  return v.codec;
}

/**
 * Alur: validasi -> cek dukungan -> dialog simpan -> (decode audio) -> render+encode+mux di memori -> tulis berkas.
 * Berkas hanya ditulis setelah seluruh MP4 selesai, jadi batal/gagal di tengah tidak meninggalkan berkas.
 * Tidak melempar; error masuk useExport.error dan hasil. Tidak menyentuh usePlayback.
 */
export async function runVideoExport(show: Show, options: VideoJobOptions, deps: RunDeps = defaultRunDeps): Promise<VideoOutcome> {
  const store = useExport;
  if (store.getState().running) return fail(new VideoExportError("encoder-failed", "Export lain sedang berjalan"), false);
  const wantAudio = options.includeAudio && show.audio !== null;
  try {
    const plan = createFramePlan(show, options.fps);
    const invalid = validateVideoJob(show, plan, options.resolution, wantAudio);
    if (invalid) throw invalid;
    const codec = requireSupport(await deps.probe(), options.resolution, wantAudio);

    const path = await deps.pickSavePath(defaultVideoName(show));
    if (!path) return { status: "cancelled" };

    store.getState().set({ running: "video", progress: 0, etaSeconds: null, error: null, cancelRequested: false });
    const cancelled = () => store.getState().cancelRequested;

    let audio: { source: AudioSourceData; offsetSeconds: number } | null = null;
    if (wantAudio) {
      audio = { source: await deps.loadAudio(show), offsetSeconds: options.audioOffsetSeconds };
      if (cancelled()) throw new VideoExportError("cancelled", MSG.cancelled);
    }

    const size = resolutionSize(options.resolution);
    const started = deps.now();
    const pipelineDeps = deps.createPipelineDeps({
      isCancelled: cancelled,
      onProgress: (p) => {
        const elapsed = (deps.now() - started) / 1000;
        store.getState().set({ progress: p, etaSeconds: estimateEta(elapsed, p) });
      },
      createRenderer: (w, h) => createFrameRenderer({ show, plan, options, width: w, height: h, createCanvas: createDomCanvas }),
    });
    const bytes = await runVideoPipeline({ plan, size, videoCodec: codec, videoBitrate: defaultVideoBitrate(options.resolution), audio }, pipelineDeps);

    try {
      await deps.writeFile(path, bytes);
    } catch (e) {
      throw classifyWriteError(e, path);
    }
    return { status: "saved", path, frames: plan.frameCount, bytes: bytes.byteLength, withAudio: audio !== null };
  } catch (e) {
    const err = classifyUnknown(e);
    if (err.code === "cancelled") return { status: "cancelled" };
    return fail(err, true);
  } finally {
    store.getState().set({ running: null, cancelRequested: false, etaSeconds: null });
  }
}

function fail(err: VideoExportError, publish: boolean): VideoOutcome {
  if (publish) useExport.getState().set({ error: err.message });
  return { status: "error", code: err.code, message: err.message, canRetryWithoutAudio: err.canRetryWithoutAudio };
}

export function requestCancelVideoExport(): void {
  useExport.getState().set({ cancelRequested: true });
}

