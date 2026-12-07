import { describe, expect, it } from "vitest";
import { createTempoMap } from "../../tempo";
import { audioSecondsToCount, countToAudioSeconds, isAudibleAt } from "../time";

const tm = (tempo: number, tempoMap: { count: number; bpm: number }[] = []) =>
  createTempoMap({ tempo, timeSignature: { beats: 4, unit: 4 }, tempoMap });

describe("waktu audio <-> count", () => {
  it("tanpa offset: 120 bpm, count 4 = 2 detik", () => {
    expect(countToAudioSeconds(tm(120), 4, 0)).toBeCloseTo(2);
  });
  it("offset positif: audio sudah berjalan saat count 0", () => {
    expect(countToAudioSeconds(tm(120), 0, 3)).toBeCloseTo(3);
    expect(countToAudioSeconds(tm(120), 4, 3)).toBeCloseTo(5);
    expect(audioSecondsToCount(tm(120), 3, 3)).toBeCloseTo(0);
  });
  it("offset negatif: audio mulai setelah count 0", () => {
    expect(countToAudioSeconds(tm(120), 0, -2)).toBeCloseTo(-2);
    expect(countToAudioSeconds(tm(120), 8, -2)).toBeCloseTo(2);
    expect(audioSecondsToCount(tm(120), 0, -2)).toBeCloseTo(4);
  });
  it("tempo berubah: roundtrip dan nilai benar", () => {
    const t = tm(120, [{ count: 8, bpm: 60 }]); // 8 count = 4 s, lalu 1 s per count
    expect(countToAudioSeconds(t, 10, 0)).toBeCloseTo(6);
    expect(countToAudioSeconds(t, 10, 1)).toBeCloseTo(7);
    expect(audioSecondsToCount(t, 7, 1)).toBeCloseTo(10);
    for (const off of [-1.5, 0, 2.25]) for (const c of [0, 3, 8, 12.5]) expect(audioSecondsToCount(t, countToAudioSeconds(t, c, off), off)).toBeCloseTo(c);
  });
  it("isAudibleAt", () => {
    expect(isAudibleAt(-0.1, 10)).toBe(false);
    expect(isAudibleAt(0, 10)).toBe(true);
    expect(isAudibleAt(10, 10)).toBe(false);
  });
});
