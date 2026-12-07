/**
 * Adapter nyata: WebCodecs (VideoEncoder/AudioEncoder) + mp4-muxer (in-memory) di balik ports.ts.
 * TIDAK diuji otomatis (Node tidak punya WebCodecs); diverifikasi manual di WebView2 (lihat docs/packages/export-video.md).
 */
import { ArrayBufferTarget, Muxer } from "mp4-muxer";
import { createDomCanvas } from "./renderFrame";
import type { AudioEncoderPort, EncoderHandlers, MuxerConfig, MuxerPort, PipelineDeps, VideoEncoderPort } from "./ports";

export function createWebCodecsVideoEncoder(h: EncoderHandlers): VideoEncoderPort {
  const enc = new VideoEncoder({
    output: (chunk, meta) => h.onChunk(chunk, meta),
    error: (e) => h.onError(e),
  });
  return {
    configure: (c) =>
      enc.configure({
        codec: c.codec,
        width: c.width,
        height: c.height,
        bitrate: c.bitrate,
        framerate: c.framerate,
        avc: { format: "avc" },
        latencyMode: "quality",
      } as VideoEncoderConfig),
    encodeFrame(canvas, timestampUs, durationUs, keyFrame) {
      const frame = new VideoFrame(canvas as CanvasImageSource, { timestamp: timestampUs, duration: durationUs });
      try {
        enc.encode(frame, { keyFrame });
      } finally {
        frame.close();
      }
    },
    get queueSize() {
      return enc.encodeQueueSize;
    },
    flush: () => enc.flush(),
    close() {
      if (enc.state !== "closed") enc.close();
    },
  };
}

export function createWebCodecsAudioEncoder(h: EncoderHandlers): AudioEncoderPort {
  const enc = new AudioEncoder({
    output: (chunk, meta) => h.onChunk(chunk, meta),
    error: (e) => h.onError(e),
  });
  return {
    configure: (c) => enc.configure({ codec: c.codec, sampleRate: c.sampleRate, numberOfChannels: c.numberOfChannels, bitrate: c.bitrate }),
    encodePcm(timestampUs, sampleRate, planar) {
      const frames = planar[0]?.length ?? 0;
      if (frames === 0) return;
      const data = new Float32Array(frames * planar.length);
      planar.forEach((ch, i) => data.set(ch, i * frames));
      const ad = new AudioData({ format: "f32-planar", sampleRate, numberOfFrames: frames, numberOfChannels: planar.length, timestamp: timestampUs, data });
      try {
        enc.encode(ad);
      } finally {
        ad.close();
      }
    },
    get queueSize() {
      return enc.encodeQueueSize;
    },
    flush: () => enc.flush(),
    close() {
      if (enc.state !== "closed") enc.close();
    },
  };
}

/** MP4 faststart in-memory: seluruh hasil ditahan di RAM sampai finalize (lihat batas memori di dokumentasi). */
export function createMp4MuxerPort(c: MuxerConfig): MuxerPort {
  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: { codec: "avc", width: c.width, height: c.height, frameRate: c.fps },
    audio: c.audio ? { codec: "aac", sampleRate: c.audio.sampleRate, numberOfChannels: c.audio.numberOfChannels } : undefined,
    fastStart: "in-memory",
    firstTimestampBehavior: "cross-track-offset",
  });
  return {
    addVideoChunk: (chunk, meta) => muxer.addVideoChunk(chunk as EncodedVideoChunk, meta as EncodedVideoChunkMetadata | undefined),
    addAudioChunk: (chunk, meta) => muxer.addAudioChunk(chunk as EncodedAudioChunk, meta as EncodedAudioChunkMetadata | undefined),
    finalize() {
      muxer.finalize();
      return new Uint8Array(target.buffer);
    },
  };
}

export const yieldViaTimeout = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

/** Dependensi pipeline nyata; `createRenderer`, `isCancelled`, `onProgress` diisi pemanggil. */
export function createRealPipelineDeps(
  parts: Pick<PipelineDeps, "createRenderer" | "isCancelled" | "onProgress">,
): PipelineDeps {
  return {
    ...parts,
    createVideoEncoder: createWebCodecsVideoEncoder,
    createAudioEncoder: createWebCodecsAudioEncoder,
    createMuxer: createMp4MuxerPort,
    yieldToUi: yieldViaTimeout,
    now: () => performance.now(),
  };
}

export { createDomCanvas };
