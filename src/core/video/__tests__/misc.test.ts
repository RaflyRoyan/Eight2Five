import { describe, expect, it } from "vitest";
import { estimateEta, renderProgress, RENDER_PROGRESS_WEIGHT } from "../progress";
import { classifyAudioError, classifyUnknown, classifyWriteError, VideoExportError } from "../errors";
import { estimateOutputBytes, MAX_IN_MEMORY_BYTES, validateVideoJob } from "../validate";
import { createFramePlan } from "../framePlan";
import { mkSet, mkShow } from "./helpers";

describe("progres dan ETA", () => {
  it("progres proporsional, dibatasi 97% sebelum finalisasi", () => {
    expect(renderProgress(0, 100)).toBe(0);
    expect(renderProgress(50, 100)).toBeCloseTo(0.485, 9);
    expect(renderProgress(100, 100)).toBeCloseTo(RENDER_PROGRESS_WEIGHT, 9);
    expect(renderProgress(500, 100)).toBeCloseTo(RENDER_PROGRESS_WEIGHT, 9);
    expect(renderProgress(5, 0)).toBe(0);
  });
  it("ETA dari laju", () => {
    expect(estimateEta(10, 0.5)).toBeCloseTo(10, 9);
    expect(estimateEta(30, 0.25)).toBeCloseTo(90, 9);
    expect(estimateEta(5, 1)).toBe(0);
  });
  it("ETA null saat terlalu dini", () => {
    expect(estimateEta(0.1, 0.5)).toBeNull();
    expect(estimateEta(10, 0.01)).toBeNull();
  });
});

describe("pemetaan error", () => {
  it("tulis: disk penuh, izin, dipakai, lainnya", () => {
    expect(classifyWriteError(new Error("os error 112"), "C:/a.mp4").code).toBe("write-disk-full");
    expect(classifyWriteError("There is not enough space on the disk", "C:/a.mp4").code).toBe("write-disk-full");
    expect(classifyWriteError(new Error("forbidden path: C:/a.mp4"), "C:/a.mp4").code).toBe("write-forbidden");
    expect(classifyWriteError(new Error("Access is denied. (os error 5)"), "C:/a.mp4").code).toBe("write-forbidden");
    expect(classifyWriteError(new Error("os error 32"), "C:/a.mp4").code).toBe("write-busy");
    const other = classifyWriteError(new Error("aneh"), "C:/a.mp4");
    expect(other.code).toBe("write-failed");
    expect(other.message).toContain("C:/a.mp4");
  });
  it("audio hilang/izin/decode -> dapat dicoba tanpa audio", () => {
    expect(classifyAudioError({ kind: "not-found" }, "x.mp3").code).toBe("audio-missing");
    expect(classifyAudioError({ kind: "forbidden" }, "x.mp3").code).toBe("audio-forbidden");
    const dec = classifyAudioError(new Error("EncodingError"), "x.mp3");
    expect(dec.code).toBe("audio-decode");
    expect(dec.canRetryWithoutAudio).toBe(true);
    expect(new VideoExportError("write-failed", "x").canRetryWithoutAudio).toBe(false);
  });
  it("error tak dikenal -> encoder-failed; VideoExportError dipertahankan", () => {
    expect(classifyUnknown(new Error("boom")).code).toBe("encoder-failed");
    const e = new VideoExportError("cancelled", "c");
    expect(classifyUnknown(e)).toBe(e);
  });
});

describe("validasi job", () => {
  const ok = mkShow([mkSet("a", 0, 8, { p: { x: 1, y: 1 } })]);
  it("show kosong / tanpa performer / durasi 0", () => {
    expect(validateVideoJob(mkShow([]), createFramePlan(mkShow([])), "720p", false)?.code).toBe("empty-show");
    const noPerf = mkShow([mkSet("a", 0, 8)], { performers: [] });
    expect(validateVideoJob(noPerf, createFramePlan(noPerf), "720p", false)?.code).toBe("empty-show");
    const zero = mkShow([mkSet("a", 0, 0)]);
    expect(validateVideoJob(zero, createFramePlan(zero), "720p", false)?.code).toBe("empty-show");
  });
  it("show normal lolos; terlalu besar ditolak", () => {
    expect(validateVideoJob(ok, createFramePlan(ok), "1080p", true)).toBeNull();
    expect(estimateOutputBytes(8, "720p", false)).toBe(4_000_000);
    const huge = mkShow([mkSet("a", 0, 8)], { tempo: 0.5 });
    const plan = { ...createFramePlan(huge), durationSeconds: 1e6 };
    expect(estimateOutputBytes(plan.durationSeconds, "1080p", true)).toBeGreaterThan(MAX_IN_MEMORY_BYTES);
    expect(validateVideoJob(huge, plan, "1080p", true)?.code).toBe("too-large");
  });
});
