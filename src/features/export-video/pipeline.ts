import {
  AUDIO_BITRATE,
  AUDIO_CHANNELS,
  AUDIO_CODEC,
  AUDIO_SAMPLE_RATE,
  audioChunkAt,
  audioChunkCount,
  fillAudioChunk,
  frameDurationUs,
  frameTimestampUs,
  renderProgress,
  totalAudioSamples,
  VideoExportError,
  MSG,
  classifyUnknown,
  type AudioSourceData,
  type Size,
  type VideoFramePlan,
} from "../../core/video";
import type { PipelineDeps } from "./ports";

export interface PipelineJob {
  plan: VideoFramePlan;
  size: Size;
  /** String codec hasil probe, mis. "avc1.64001f". */
  videoCodec: string;
  videoBitrate: number;
  /** null = tanpa audio. */
  audio: { source: AudioSourceData; offsetSeconds: number } | null;
}

/** Antrian encoder maksimum sebelum render berhenti menunggu (backpressure). */
export const MAX_VIDEO_QUEUE = 8;
export const MAX_AUDIO_QUEUE = 24;
/** Keyframe tiap N detik (memudahkan seek di pemutar). */
export const KEYFRAME_INTERVAL_SECONDS = 2;
/** Yield ke UI bila sudah bekerja selama ini (ms) tanpa jeda. */
export const YIELD_EVERY_MS = 12;

/**
 * Render offline -> encode -> mux. Mengembalikan byte MP4 (in-memory). Tidak menulis berkas apa pun.
 * Selalu menutup encoder dan renderer (sukses, error, atau batal). Batal = melempar VideoExportError("cancelled").
 */
export async function runVideoPipeline(job: PipelineJob, deps: PipelineDeps): Promise<Uint8Array> {
  const { plan, size } = job;
  const fps = plan.fps;
  let fatal: unknown = null;
  const fail = (e: unknown) => {
    if (fatal === null) fatal = e;
  };

  const audioCfg = job.audio ? { sampleRate: AUDIO_SAMPLE_RATE, numberOfChannels: AUDIO_CHANNELS } : null;
  const muxer = deps.createMuxer({ width: size.width, height: size.height, fps, audio: audioCfg });
  const renderer = deps.createRenderer(size.width, size.height);
  const venc = deps.createVideoEncoder({
    onChunk: (c, m) => {
      try {
        muxer.addVideoChunk(c, m);
      } catch (e) {
        fail(e);
      }
    },
    onError: fail,
  });
  const aenc = job.audio
    ? deps.createAudioEncoder({
        onChunk: (c, m) => {
          try {
            muxer.addAudioChunk(c, m);
          } catch (e) {
            fail(e);
          }
        },
        onError: fail,
      })
    : null;

  const checkpoint = () => {
    if (deps.isCancelled()) throw new VideoExportError("cancelled", MSG.cancelled);
    if (fatal !== null) throw classifyUnknown(fatal);
  };

  try {
    venc.configure({ codec: job.videoCodec, width: size.width, height: size.height, bitrate: job.videoBitrate, framerate: fps });
    aenc?.configure({ codec: AUDIO_CODEC, sampleRate: AUDIO_SAMPLE_RATE, numberOfChannels: AUDIO_CHANNELS, bitrate: AUDIO_BITRATE });

    // Audio dibagi ke chunk 1024 sampel pada timeline video; durasi audio = durasi frame (frameCount/fps).
    const totalSamples = totalAudioSamples(plan.frameCount / fps, AUDIO_SAMPLE_RATE);
    const nAudio = job.audio ? audioChunkCount(totalSamples) : 0;
    let nextAudio = 0;
    const feedAudioUntil = async (untilUs: number) => {
      if (!job.audio || !aenc) return;
      while (nextAudio < nAudio) {
        const chunk = audioChunkAt(nextAudio, totalSamples, AUDIO_SAMPLE_RATE);
        if (chunk.timestampUs >= untilUs) break;
        while (aenc.queueSize > MAX_AUDIO_QUEUE) {
          await deps.yieldToUi();
          checkpoint();
        }
        const planar = fillAudioChunk(job.audio.source, job.audio.offsetSeconds, chunk, AUDIO_SAMPLE_RATE, AUDIO_CHANNELS);
        aenc.encodePcm(chunk.timestampUs, AUDIO_SAMPLE_RATE, planar);
        nextAudio++;
      }
    };

    const keyEvery = Math.max(1, Math.round(KEYFRAME_INTERVAL_SECONDS * fps));
    let lastYield = deps.now();
    for (let i = 0; i < plan.frameCount; i++) {
      checkpoint();
      while (venc.queueSize > MAX_VIDEO_QUEUE) {
        await deps.yieldToUi();
        lastYield = deps.now();
        checkpoint();
      }
      renderer.render(i);
      venc.encodeFrame(renderer.canvas, frameTimestampUs(i, fps), frameDurationUs(i, fps), i % keyEvery === 0);
      await feedAudioUntil(frameTimestampUs(i + 1, fps));
      deps.onProgress(renderProgress(i + 1, plan.frameCount));
      if (deps.now() - lastYield >= YIELD_EVERY_MS) {
        await deps.yieldToUi();
        lastYield = deps.now();
      }
    }
    await feedAudioUntil(Number.POSITIVE_INFINITY);
    checkpoint();

    try {
      await venc.flush();
      await aenc?.flush();
    } catch (e) {
      // encoder yang error menolak flush; error aslinya lebih informatif
      throw classifyUnknown(fatal ?? e);
    }
    checkpoint();
    const bytes = muxer.finalize();
    deps.onProgress(1);
    return bytes;
  } catch (e) {
    throw classifyUnknown(e);
  } finally {
    safely(() => venc.close());
    safely(() => aenc?.close());
    safely(() => renderer.dispose?.());
  }
}

function safely(fn: () => void): void {
  try {
    fn();
  } catch {
    /* encoder sudah tertutup */
  }
}
