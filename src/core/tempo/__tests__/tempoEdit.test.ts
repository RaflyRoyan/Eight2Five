import { describe, expect, it } from "vitest";
import { addTempoChange, firstFreeCount, normalizeTempoMap, removeTempoChange, updateTempoChange } from "../tempoEdit";

const m = [{ count: 8, bpm: 140 }, { count: 24, bpm: 100 }];

describe("tempoEdit", () => {
  it("add: menyisipkan terurut dan menggantikan count yang sama", () => {
    expect(addTempoChange(m, { count: 16, bpm: 90 }).map((c) => c.count)).toEqual([8, 16, 24]);
    expect(addTempoChange(m, { count: 8, bpm: 150 })).toEqual([{ count: 8, bpm: 150 }, { count: 24, bpm: 100 }]);
  });
  it("add: count 0, pecahan, atau BPM di luar batas ditolak (peta tak berubah)", () => {
    expect(addTempoChange(m, { count: 0, bpm: 100 })).toEqual(m);
    expect(addTempoChange(m, { count: 2.5, bpm: 100 })).toEqual(m);
    expect(addTempoChange(m, { count: 5, bpm: 10 })).toEqual(m);
    expect(addTempoChange(m, { count: 5, bpm: 301 })).toEqual(m);
  });
  it("update: ganti bpm, count, dan time signature; urut ulang", () => {
    expect(updateTempoChange(m, 0, { bpm: 150 })![0].bpm).toBe(150);
    expect(updateTempoChange(m, 0, { count: 40 })!.map((c) => c.count)).toEqual([24, 40]);
    expect(updateTempoChange(m, 1, { timeSignature: { beats: 3, unit: 4 } })![1].timeSignature).toEqual({ beats: 3, unit: 4 });
  });
  it("update: timeSignature null menghapus override", () => {
    const withTs = [{ count: 8, bpm: 140, timeSignature: { beats: 3, unit: 4 } }];
    expect(updateTempoChange(withTs, 0, { timeSignature: null })![0].timeSignature).toBeUndefined();
  });
  it("update: null bila bentrok, tidak valid, atau index salah", () => {
    expect(updateTempoChange(m, 0, { count: 24 })).toBeNull();
    expect(updateTempoChange(m, 0, { count: 0 })).toBeNull();
    expect(updateTempoChange(m, 0, { bpm: 5 })).toBeNull();
    expect(updateTempoChange(m, 9, { bpm: 100 })).toBeNull();
  });
  it("remove dan firstFreeCount", () => {
    expect(removeTempoChange(m, 0)).toEqual([{ count: 24, bpm: 100 }]);
    expect(firstFreeCount(m, 8)).toBe(9);
    expect(firstFreeCount(m, 0)).toBe(1);
  });
  it("normalize: buang entri tak valid dan urutkan", () => {
    expect(normalizeTempoMap([{ count: 9, bpm: 100 }, { count: -1, bpm: 100 }, { count: 3, bpm: 100 }]).map((c) => c.count)).toEqual([3, 9]);
  });
});
