import { createFramePlan } from "../../../core/video";
import { mkSet, mkShow } from "../../../core/video/__tests__/helpers";
import type { AudioEncoderPort, ChunkLike, EncoderHandlers, FrameRenderer, MuxerConfig, MuxerPort, PipelineDeps, VideoEncoderPort } from "../ports";

export interface Log {
  events: string[];
  videoChunks: ChunkLike[];
  audioChunks: ChunkLike[];
  encodedFrames: Array<{ ts: number; dur: number; key: boolean }>;
  audioIn: Array<{ ts: number; frames: number; channels: number }>;
  renders: number[];
  closed: { video: number; audio: number; renderer: number };
  finalized: number;
  muxerConfig: MuxerConfig | null;
}

export function newLog(): Log {
  return { events: [], videoChunks: [], audioChunks: [], encodedFrames: [], audioIn: [], renders: [], closed: { video: 0, audio: 0, renderer: 0 }, finalized: 0, muxerConfig: null };
}

export interface FakeOpts {
  cancelAfterRenders?: number;
  /** Selalu "penuh" selama N pengecekan lalu mengalir (uji backpressure). */
  videoQueueBusyChecks?: number;
  videoEncodeThrowsAt?: number;
  errorOnFlush?: Error;
  finalizeThrows?: Error;
}

export function makeFakes(log: Log, o: FakeOpts = {}) {
  let cancelled = false;
  let busyChecks = o.videoQueueBusyChecks ?? 0;
  let maxQueueSeen = 0;
  const progress: number[] = [];
  let yields = 0;
  let clock = 0;

  const deps: PipelineDeps = {
    createRenderer: (): FrameRenderer => ({
      canvas: { fake: "canvas" },
      render(i) {
        log.renders.push(i);
        log.events.push(`render ${i}`);
        if (o.cancelAfterRenders !== undefined && log.renders.length >= o.cancelAfterRenders) cancelled = true;
      },
      dispose: () => void log.closed.renderer++,
    }),
    createVideoEncoder: (h: EncoderHandlers): VideoEncoderPort => ({
      configure: () => void log.events.push("vconfigure"),
      encodeFrame(_c, ts, dur, key) {
        if (o.videoEncodeThrowsAt !== undefined && log.encodedFrames.length === o.videoEncodeThrowsAt) throw new Error("encoder meledak");
        log.encodedFrames.push({ ts, dur, key });
        h.onChunk({ timestamp: ts, type: key ? "key" : "delta", byteLength: 100 });
      },
      get queueSize() {
        if (busyChecks > 0) {
          busyChecks--;
          maxQueueSeen++;
          return 99;
        }
        return 0;
      },
      flush: async () => {
        log.events.push("vflush");
        if (o.errorOnFlush) throw o.errorOnFlush;
      },
      close: () => void log.closed.video++,
    }),
    createAudioEncoder: (h: EncoderHandlers): AudioEncoderPort => ({
      configure: () => void log.events.push("aconfigure"),
      encodePcm(ts, _sr, planar) {
        log.audioIn.push({ ts, frames: planar[0].length, channels: planar.length });
        h.onChunk({ timestamp: ts, type: "key", byteLength: 10 });
      },
      queueSize: 0,
      flush: async () => void log.events.push("aflush"),
      close: () => void log.closed.audio++,
    }),
    createMuxer: (c): MuxerPort => {
      log.muxerConfig = c;
      return {
        addVideoChunk: (ch) => void log.videoChunks.push(ch),
        addAudioChunk: (ch) => void log.audioChunks.push(ch),
        finalize() {
          if (o.finalizeThrows) throw o.finalizeThrows;
          log.finalized++;
          log.events.push("finalize");
          return Uint8Array.of(0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70);
        },
      };
    },
    isCancelled: () => cancelled,
    onProgress: (p) => void progress.push(p),
    yieldToUi: async () => {
      yields++;
    },
    now: () => (clock += 5),
  };
  return { deps, progress, cancel: () => (cancelled = true), get yields() { return yields; }, get maxQueueSeen() { return maxQueueSeen; } };
}

/** Show 2 set: 8 count @120bpm = 4 dtk (+ 4 dtk transisi akhir) -> 8 dtk total dengan durasi set kedua. */
export function twoSetShow() {
  const show = mkShow([mkSet("a", 0, 8, { p: { x: 20, y: 10 }, q: { x: 50, y: 20 } }), mkSet("b", 8, 8, { p: { x: 60, y: 30 }, q: { x: 50, y: 20 } })]);
  return { show, plan: createFramePlan(show) };
}
