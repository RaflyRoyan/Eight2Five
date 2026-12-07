import { describe, expect, it } from "vitest";
import { AUDIO_SAMPLE_RATE, VideoExportError } from "../../../core/video";
import { KEYFRAME_INTERVAL_SECONDS, MAX_VIDEO_QUEUE, runVideoPipeline, type PipelineJob } from "../pipeline";
import { makeFakes, newLog, twoSetShow } from "./fakes";

const base = (): PipelineJob => {
  const { plan } = twoSetShow();
  return { plan, size: { width: 1280, height: 720 }, videoCodec: "avc1.64001f", videoBitrate: 4_000_000, audio: null };
};

describe("pipeline tanpa audio", () => {
  it("jumlah frame, timestamp monoton, finalize sekali, encoder ditutup", async () => {
    const log = newLog();
    const f = makeFakes(log);
    const job = base();
    const bytes = await runVideoPipeline(job, f.deps);
    expect(bytes.byteLength).toBeGreaterThan(0);
    expect(log.renders).toEqual(Array.from({ length: job.plan.frameCount }, (_, i) => i));
    expect(log.encodedFrames).toHaveLength(241);
    expect(log.videoChunks).toHaveLength(241);
    const ts = log.videoChunks.map((c) => c.timestamp);
    for (let i = 1; i < ts.length; i++) expect(ts[i]).toBeGreaterThan(ts[i - 1]);
    expect(ts[0]).toBe(0);
    expect(ts[30]).toBe(1_000_000);
    expect(log.finalized).toBe(1);
    expect(log.closed).toEqual({ video: 1, audio: 0, renderer: 1 });
    expect(log.audioChunks).toHaveLength(0);
    expect(log.muxerConfig?.audio).toBeNull();
    // urutan: konfigurasi -> render/encode -> flush -> finalize
    expect(log.events[0]).toBe("vconfigure");
    expect(log.events.indexOf("vflush")).toBeGreaterThan(log.events.lastIndexOf("render 240"));
    expect(log.events.at(-1)).toBe("finalize");
  });

  it("keyframe tiap 2 detik", async () => {
    const log = newLog();
    await runVideoPipeline(base(), makeFakes(log).deps);
    const keys = log.encodedFrames.flatMap((f, i) => (f.key ? [i] : []));
    expect(keys).toEqual([0, 60 * 1, 120, 180, 240].slice(0, keys.length));
    expect(keys[1]).toBe(KEYFRAME_INTERVAL_SECONDS * 30);
  });

  it("progres naik monoton, berakhir 1", async () => {
    const log = newLog();
    const f = makeFakes(log);
    await runVideoPipeline(base(), f.deps);
    for (let i = 1; i < f.progress.length; i++) expect(f.progress[i]).toBeGreaterThanOrEqual(f.progress[i - 1]);
    expect(f.progress.at(-1)).toBe(1);
    expect(f.progress.some((p) => p > 0 && p < 1)).toBe(true);
  });

  it("backpressure: render menunggu sampai antrian encoder turun, UI diberi kesempatan", async () => {
    const log = newLog();
    const f = makeFakes(log, { videoQueueBusyChecks: 5 });
    await runVideoPipeline(base(), f.deps);
    expect(f.maxQueueSeen).toBe(5);
    expect(f.yields).toBeGreaterThanOrEqual(5);
    expect(log.renders).toHaveLength(241);
    expect(MAX_VIDEO_QUEUE).toBeGreaterThan(0);
  });

  it("yield ke UI berkala saat bekerja", async () => {
    const log = newLog();
    const f = makeFakes(log);
    await runVideoPipeline(base(), f.deps);
    expect(f.yields).toBeGreaterThan(10);
  });
});

describe("pipeline dengan audio", () => {
  const withAudio = (): PipelineJob => ({
    ...base(),
    audio: { source: { sampleRate: AUDIO_SAMPLE_RATE, channels: [new Float32Array(AUDIO_SAMPLE_RATE * 3).fill(0.5)] }, offsetSeconds: 0 },
  });

  it("audio menutupi seluruh durasi video, timestamp monoton, panjang total = frameCount/fps", async () => {
    const log = newLog();
    await runVideoPipeline(withAudio(), makeFakes(log).deps);
    const total = log.audioIn.reduce((s, c) => s + c.frames, 0);
    expect(total).toBe(Math.round((241 / 30) * AUDIO_SAMPLE_RATE));
    for (let i = 1; i < log.audioIn.length; i++) expect(log.audioIn[i].ts).toBeGreaterThan(log.audioIn[i - 1].ts);
    expect(log.audioIn[0].ts).toBe(0);
    expect(log.audioIn.every((c) => c.channels === 2)).toBe(true);
    expect(log.audioChunks).toHaveLength(log.audioIn.length);
    expect(log.muxerConfig?.audio).toEqual({ sampleRate: AUDIO_SAMPLE_RATE, numberOfChannels: 2 });
    expect(log.closed).toEqual({ video: 1, audio: 1, renderer: 1 });
    expect(log.events.indexOf("aflush")).toBeGreaterThan(log.events.indexOf("vflush"));
    expect(log.finalized).toBe(1);
  });

  it("audio diselingi dengan video (tidak ditumpuk di akhir)", async () => {
    const log = newLog();
    await runVideoPipeline(withAudio(), makeFakes(log).deps);
    // setelah frame ke-30 dirender, audio untuk detik pertama sudah dikirim: ada >1 audio sebelum render 240
    expect(log.audioIn.filter((c) => c.ts < 1_000_000).length).toBeGreaterThan(40);
  });
});

describe("pembatalan", () => {
  it("batal di tengah: encoder ditutup, tidak ada finalize, melempar cancelled", async () => {
    const log = newLog();
    const f = makeFakes(log, { cancelAfterRenders: 50 });
    const job = { ...base(), audio: { source: { sampleRate: AUDIO_SAMPLE_RATE, channels: [new Float32Array(1000)] }, offsetSeconds: 0 } };
    await expect(runVideoPipeline(job, f.deps)).rejects.toMatchObject({ code: "cancelled" });
    expect(log.renders).toHaveLength(50);
    expect(log.finalized).toBe(0);
    expect(log.closed).toEqual({ video: 1, audio: 1, renderer: 1 });
    expect(log.events).not.toContain("vflush");
  });

  it("batal saat menunggu backpressure", async () => {
    const log = newLog();
    const f = makeFakes(log, { videoQueueBusyChecks: 1000 });
    setTimeout(() => f.cancel(), 0);
    const p = runVideoPipeline(base(), { ...f.deps, yieldToUi: () => new Promise((r) => setTimeout(r, 1)) });
    await expect(p).rejects.toBeInstanceOf(VideoExportError);
    expect(log.finalized).toBe(0);
    expect(log.closed.video).toBe(1);
  });
});

describe("error", () => {
  it("encoder melempar di tengah: error dipetakan, semua ditutup, tanpa finalize", async () => {
    const log = newLog();
    const f = makeFakes(log, { videoEncodeThrowsAt: 10 });
    await expect(runVideoPipeline(base(), f.deps)).rejects.toMatchObject({ code: "encoder-failed" });
    expect(log.closed).toEqual({ video: 1, audio: 0, renderer: 1 });
    expect(log.finalized).toBe(0);
  });
  it("flush gagal -> encoder-failed", async () => {
    const log = newLog();
    await expect(runVideoPipeline(base(), makeFakes(log, { errorOnFlush: new Error("flush mati") }).deps)).rejects.toMatchObject({ code: "encoder-failed" });
    expect(log.closed.video).toBe(1);
  });
  it("error asinkron dari callback encoder muncul di checkpoint berikutnya", async () => {
    const log = newLog();
    const f = makeFakes(log);
    const orig = f.deps.createVideoEncoder;
    f.deps.createVideoEncoder = (h) => {
      const e = orig(h);
      const enc = e.encodeFrame.bind(e);
      let n = 0;
      e.encodeFrame = (...a) => {
        enc(...a);
        if (++n === 5) h.onError(new Error("DOMException: EncodingError"));
      };
      return e;
    };
    await expect(runVideoPipeline(base(), f.deps)).rejects.toThrow(/EncodingError/);
    expect(log.renders.length).toBeLessThan(10);
    expect(log.finalized).toBe(0);
  });
  it("finalize muxer gagal -> error, encoder tetap ditutup", async () => {
    const log = newLog();
    await expect(runVideoPipeline(base(), makeFakes(log, { finalizeThrows: new Error("muxer") }).deps)).rejects.toMatchObject({ code: "encoder-failed" });
    expect(log.closed.video).toBe(1);
  });
});
