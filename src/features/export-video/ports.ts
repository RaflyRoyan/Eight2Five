/**
 * Antarmuka yang diinjeksi ke pipeline sehingga encoder/muxer/canvas bisa diganti fake di test.
 * Implementasi nyata (WebCodecs + mp4-muxer + canvas) ada di webcodecs.ts / canvas.ts.
 */
import type { VideoJobOptions } from "../../core/video";

/** Chunk hasil encoder (EncodedVideoChunk/EncodedAudioChunk di implementasi nyata). */
export interface ChunkLike {
  readonly timestamp: number;
  readonly type: string;
  readonly byteLength: number;
}

export interface EncoderHandlers {
  onChunk(chunk: ChunkLike, meta?: unknown): void;
  onError(error: unknown): void;
}

export interface VideoEncoderPort {
  configure(config: { codec: string; width: number; height: number; bitrate: number; framerate: number }): void;
  /** `canvas` = FrameRenderer.canvas; adapter nyata membungkusnya jadi VideoFrame lalu menutupnya. */
  encodeFrame(canvas: unknown, timestampUs: number, durationUs: number, keyFrame: boolean): void;
  readonly queueSize: number;
  flush(): Promise<void>;
  close(): void;
}

export interface AudioEncoderPort {
  configure(config: { codec: string; sampleRate: number; numberOfChannels: number; bitrate: number }): void;
  /** `planar` = satu Float32Array per kanal, panjang sama. */
  encodePcm(timestampUs: number, sampleRate: number, planar: Float32Array[]): void;
  readonly queueSize: number;
  flush(): Promise<void>;
  close(): void;
}

export interface MuxerConfig {
  width: number;
  height: number;
  fps: number;
  audio: { sampleRate: number; numberOfChannels: number } | null;
}

export interface MuxerPort {
  addVideoChunk(chunk: ChunkLike, meta?: unknown): void;
  addAudioChunk(chunk: ChunkLike, meta?: unknown): void;
  /** Menutup berkas MP4 dan mengembalikan seluruh byte (target in-memory). */
  finalize(): Uint8Array;
}

export interface FrameRenderer {
  /** Objek yang diberikan ke VideoEncoderPort.encodeFrame (OffscreenCanvas / canvas). */
  readonly canvas: unknown;
  /** Gambar frame ke-i (offline, dari data). */
  render(frameIndex: number): void;
  dispose?(): void;
}

export interface PipelineDeps {
  createRenderer(width: number, height: number): FrameRenderer;
  createVideoEncoder(handlers: EncoderHandlers): VideoEncoderPort;
  createAudioEncoder(handlers: EncoderHandlers): AudioEncoderPort;
  createMuxer(config: MuxerConfig): MuxerPort;
  isCancelled(): boolean;
  /** 0..1 */
  onProgress(progress: number): void;
  /** Beri kesempatan UI (setTimeout 0 / MessageChannel). */
  yieldToUi(): Promise<void>;
  /** ms monoton (performance.now). */
  now(): number;
}

export type PipelineOptions = Pick<VideoJobOptions, "fps">;
