import { describe, expect, it } from "vitest";
import type { Show } from "../../model";
import { countFromDisplay, createTempoMap, displayCount, formatBarBeat } from "../tempoMap";

type T = Pick<Show, "tempo" | "timeSignature" | "tempoMap">;
const base: T = { tempo: 120, timeSignature: { beats: 4, unit: 4 }, tempoMap: [] };

describe("TempoMap konstan", () => {
  const m = createTempoMap(base);
  it("120 bpm = 0.5 detik per count", () => {
    expect(m.countToSeconds(0)).toBe(0);
    expect(m.countToSeconds(8)).toBeCloseTo(4);
    expect(m.secondsToCount(4)).toBeCloseTo(8);
  });
  it("pecahan count", () => {
    expect(m.countToSeconds(2.5)).toBeCloseTo(1.25);
    expect(m.secondsToCount(0.25)).toBeCloseTo(0.5);
  });
  it("bpmAt dan timeSignatureAt", () => {
    expect(m.bpmAt(100)).toBe(120);
    expect(m.timeSignatureAt(0)).toEqual({ beats: 4, unit: 4 });
  });
  it("count negatif diperluas linear (pre-roll)", () => {
    expect(m.countToSeconds(-2)).toBeCloseTo(-1);
    expect(m.secondsToCount(-1)).toBeCloseTo(-2);
  });
});

describe("TempoMap tempo berubah", () => {
  const show: T = { ...base, tempoMap: [{ count: 8, bpm: 60 }, { count: 12, bpm: 240 }] };
  const m = createTempoMap(show);
  it("integral piecewise", () => {
    expect(m.countToSeconds(8)).toBeCloseTo(4); // 8 * 0.5
    expect(m.countToSeconds(12)).toBeCloseTo(8); // + 4 * 1
    expect(m.countToSeconds(16)).toBeCloseTo(9); // + 4 * 0.25
    expect(m.countToSeconds(10)).toBeCloseTo(6);
  });
  it("bpmAt: perubahan berlaku mulai count-nya", () => {
    expect(m.bpmAt(7.99)).toBe(120);
    expect(m.bpmAt(8)).toBe(60);
    expect(m.bpmAt(12)).toBe(240);
  });
  it("round-trip count -> detik -> count", () => {
    for (const c of [0, 0.3, 4, 7.9, 8, 9.25, 11.999, 12, 15.5, 40]) {
      expect(m.secondsToCount(m.countToSeconds(c))).toBeCloseTo(c, 9);
    }
  });
  it("round-trip detik -> count -> detik, monoton naik", () => {
    let prev = -1;
    for (const s of [0, 1, 3.999, 4, 5.5, 8, 8.1, 20]) {
      expect(m.countToSeconds(m.secondsToCount(s))).toBeCloseTo(s, 9);
      const c = m.secondsToCount(s);
      expect(c).toBeGreaterThan(prev);
      prev = c;
    }
  });
  it("masukan tidak urut, count <= 0, bpm tidak valid", () => {
    const m2 = createTempoMap({
      ...base,
      tempoMap: [{ count: 8, bpm: -5 }, { count: 0, bpm: 999 }, { count: 4, bpm: 60 }],
    });
    expect(m2.bpmAt(0)).toBe(120);
    expect(m2.bpmAt(5)).toBe(60);
    expect(m2.bpmAt(9)).toBe(60); // bpm tidak valid mewarisi sebelumnya
  });
});

describe("birama/ketukan", () => {
  const m = createTempoMap(base);
  it("4/4, 1-based", () => {
    expect(m.barBeatAt(0)).toMatchObject({ bar: 1, beat: 1, fraction: 0, beatsInBar: 4 });
    expect(m.barBeatAt(3)).toMatchObject({ bar: 1, beat: 4 });
    expect(m.barBeatAt(4)).toMatchObject({ bar: 2, beat: 1 });
    expect(m.barBeatAt(9)).toMatchObject({ bar: 3, beat: 2 });
    expect(formatBarBeat(m.barBeatAt(9))).toBe("Birama 3, ketukan 2");
  });
  it("pecahan count", () => {
    const bb = m.barBeatAt(9.5);
    expect(bb).toMatchObject({ bar: 3, beat: 2 });
    expect(bb.fraction).toBeCloseTo(0.5);
    expect(formatBarBeat(bb)).toBe("Birama 3, ketukan 2.5");
  });
  it("galat floating tidak menggeser ketukan", () => {
    expect(m.barBeatAt(2.9999999999999)).toMatchObject({ bar: 1, beat: 4, fraction: 0 });
  });
  it("time signature berubah: 4/4 lalu 3/4 lalu 6/4", () => {
    const m2 = createTempoMap({
      ...base,
      tempoMap: [
        { count: 8, bpm: 120, timeSignature: { beats: 3, unit: 4 } },
        { count: 17, bpm: 100, timeSignature: { beats: 6, unit: 4 } },
      ],
    });
    expect(m2.barBeatAt(7)).toMatchObject({ bar: 2, beat: 4 });
    expect(m2.barBeatAt(8)).toMatchObject({ bar: 3, beat: 1, beatsInBar: 3 });
    expect(m2.barBeatAt(10)).toMatchObject({ bar: 3, beat: 3 });
    expect(m2.barBeatAt(11)).toMatchObject({ bar: 4, beat: 1 });
    expect(m2.barBeatAt(16)).toMatchObject({ bar: 5, beat: 3 });
    expect(m2.barBeatAt(17)).toMatchObject({ bar: 6, beat: 1, beatsInBar: 6 });
    expect(m2.timeSignatureAt(20)).toEqual({ beats: 6, unit: 4 });
  });
  it("perubahan tempo tanpa time signature mewarisi yang lama", () => {
    const m2 = createTempoMap({ ...base, tempoMap: [{ count: 8, bpm: 90 }] });
    expect(m2.timeSignatureAt(10)).toEqual({ beats: 4, unit: 4 });
    expect(m2.barBeatAt(10)).toMatchObject({ bar: 3, beat: 3 });
  });
  it("perubahan di tengah birama memulai birama baru di titik itu", () => {
    const m2 = createTempoMap({ ...base, tempoMap: [{ count: 6, bpm: 120, timeSignature: { beats: 3, unit: 4 } }] });
    expect(m2.barBeatAt(5)).toMatchObject({ bar: 2, beat: 2 });
    expect(m2.barBeatAt(6)).toMatchObject({ bar: 3, beat: 1 });
  });
  it("count negatif", () => {
    expect(m.barBeatAt(-1)).toMatchObject({ bar: 0, beat: 4 });
  });
});

describe("count tampilan 1-based (D15)", () => {
  it("0-based internal ke 1-based", () => {
    expect(displayCount(0)).toBe(1);
    expect(displayCount(7.9)).toBe(8);
    expect(displayCount(2.9999999999999)).toBe(4);
    expect(countFromDisplay(1)).toBe(0);
  });
});
