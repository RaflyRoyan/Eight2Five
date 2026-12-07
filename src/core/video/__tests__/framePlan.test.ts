import { describe, expect, it } from "vitest";
import { createFramePlan, frameCountFor, frameDurationUs, frameTimestampUs } from "../framePlan";
import { createTempoMap } from "../../tempo";
import { sceneForFrame } from "../frameScene";
import { mkSet, mkShow } from "./helpers";

const P = (x: number, y: number) => ({ p: { x, y }, q: { x: 50, y: 20 } });

describe("framePlan", () => {
  it("tempo konstan 120 bpm: 16 count = 8 dtk -> 241 frame, frame i di i/30", () => {
    const show = mkShow([mkSet("a", 0, 8, P(0, 0)), mkSet("b", 8, 8, P(8, 16))]);
    const plan = createFramePlan(show);
    expect(plan.durationSeconds).toBeCloseTo(8, 9);
    expect(plan.frameCount).toBe(241);
    expect(plan.timeOfFrame(0)).toBe(0);
    expect(plan.timeOfFrame(30)).toBe(1);
    expect(plan.timeOfFrame(240)).toBe(8);
  });

  it("tempo berubah: durasi mengikuti integral tempo", () => {
    // 8 count @120 (4 dtk) + 8 count @60 (8 dtk) = 12 dtk
    const show = mkShow([mkSet("a", 0, 8, P(0, 0)), mkSet("b", 8, 8, P(8, 16))], { tempoMap: [{ count: 8, bpm: 60 }] });
    const plan = createFramePlan(show);
    expect(plan.durationSeconds).toBeCloseTo(12, 9);
    expect(plan.frameCount).toBe(361);
    const tempo = createTempoMap(show);
    // frame di t=4 dtk = count 8; frame di t=6 dtk = count 10 (tempo 60: 1 count/dtk)
    expect(sceneForFrame(show, tempo, plan, 120).count).toBeCloseTo(8, 6);
    expect(sceneForFrame(show, tempo, plan, 180).count).toBeCloseTo(10, 6);
  });

  it("satu set: durasi = durationCounts set itu, posisi tetap", () => {
    const show = mkShow([mkSet("a", 0, 4, P(5, 5))]);
    const plan = createFramePlan(show);
    expect(plan.durationSeconds).toBeCloseTo(2, 9);
    expect(plan.frameCount).toBe(61);
    expect(sceneForFrame(show, createTempoMap(show), plan, 30).positions.p).toEqual({ x: 5, y: 5 });
  });

  it("show kosong: 0 frame", () => {
    const plan = createFramePlan(mkShow([]));
    expect(plan.frameCount).toBe(0);
    expect(plan.durationSeconds).toBe(0);
  });

  it("satu set durasi 0: 1 frame", () => {
    expect(createFramePlan(mkShow([mkSet("a", 0, 0, P(1, 1))])).frameCount).toBe(1);
  });

  it("pembulatan frame terakhir: selalu mencakup akhir show", () => {
    expect(frameCountFor(10, 30)).toBe(301);
    expect(frameCountFor(10.01, 30)).toBe(302); // 300.3 -> 301, +1
    expect(frameCountFor(10 - 1e-9, 30)).toBe(301); // derau float tidak menambah frame
    expect(frameCountFor(1 / 30, 30)).toBe(2);
    // durasi pecahan: 7 count @ 90 bpm = 4.6667 dtk = 140 frame -> 141
    const show = mkShow([mkSet("a", 0, 7, P(0, 0))], { tempo: 90 });
    const plan = createFramePlan(show);
    expect(plan.frameCount).toBe(141);
    expect(plan.timeOfFrame(plan.frameCount - 1)).toBeGreaterThanOrEqual(plan.durationSeconds - 1e-9);
    expect(plan.timeOfFrame(plan.frameCount - 2)).toBeLessThan(plan.durationSeconds);
  });

  it("frame terakhir di-clamp ke posisi akhir show", () => {
    const show = mkShow([mkSet("a", 0, 8, P(0, 0)), mkSet("b", 8, 7, P(8, 16))], { tempo: 100 });
    const plan = createFramePlan(show);
    const last = sceneForFrame(show, createTempoMap(show), plan, plan.frameCount - 1);
    expect(last.count).toBeCloseTo(plan.endCount, 9);
    expect(last.positions.p).toEqual({ x: 8, y: 16 });
  });

  it("frame -> posisi di tengah transisi", () => {
    const show = mkShow([mkSet("a", 0, 8, P(0, 0)), mkSet("b", 8, 8, P(8, 16))]);
    const plan = createFramePlan(show);
    // t = 2 dtk -> count 4 (setengah transisi)
    const s = sceneForFrame(show, createTempoMap(show), plan, 60);
    expect(s.positions.p.x).toBeCloseTo(4, 9);
    expect(s.positions.p.y).toBeCloseTo(8, 9);
  });

  it("timestamp mikrodetik monoton dan jumlah durasi = timestamp frame terakhir", () => {
    let sum = 0;
    for (let i = 0; i < 300; i++) {
      expect(frameDurationUs(i, 30)).toBeGreaterThan(33000);
      expect(frameTimestampUs(i + 1, 30)).toBeGreaterThan(frameTimestampUs(i, 30));
      sum += frameDurationUs(i, 30);
    }
    expect(sum).toBe(frameTimestampUs(300, 30));
    expect(frameTimestampUs(300, 30)).toBe(10_000_000);
  });
});

describe("overlay", () => {
  const show = mkShow([mkSet("a", 0, 8, P(0, 0)), mkSet("b", 8, 8, P(8, 16))]);
  const plan = createFramePlan(show);
  const tempo = createTempoMap(show);
  it("count 1-based (D15), nama set aktif, birama/ketukan", () => {
    const f0 = sceneForFrame(show, tempo, plan, 0).overlay;
    expect(f0.countNumber).toBe(1);
    expect(f0.countLabel).toBe("Count 1");
    expect(f0.setName).toBe("Set a");
    expect(f0.barBeatLabel).toBe("Birama 1, ketukan 1");
    const f = sceneForFrame(show, tempo, plan, 2 * 30 * 2).overlay; // t=4 dtk -> count 8
    expect(f.setName).toBe("Set b");
    expect(f.countNumber).toBe(9);
    expect(f.barBeatLabel).toBe("Birama 3, ketukan 1");
  });
  it("count terakhir dijepit ke endCount", () => {
    const last = sceneForFrame(show, tempo, plan, plan.frameCount - 1).overlay;
    expect(last.countNumber).toBe(16);
  });
});
