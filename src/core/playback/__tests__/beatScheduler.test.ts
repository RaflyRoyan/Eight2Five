import { describe, expect, it } from "vitest";
import { createTempoMap } from "../../tempo";
import { BeatScheduler, beatsInRange } from "../beatScheduler";

const base = { tempo: 120, timeSignature: { beats: 4, unit: 4 }, tempoMap: [] as { count: number; bpm: number; timeSignature?: { beats: number; unit: number } }[] };

describe("beatsInRange", () => {
  const g = createTempoMap(base);
  it("jumlah ketukan: 120 bpm, 4 detik = 8 ketukan", () => {
    expect(beatsInRange(g, 0, 4)).toHaveLength(8);
  });
  it("rentang setengah-terbuka [from,to)", () => {
    expect(beatsInRange(g, 0.5, 1.5).map((b) => b.count)).toEqual([1, 2]);
  });
  it("aksen di ketukan 1 tiap birama", () => {
    const b = beatsInRange(g, 0, 4);
    expect(b.map((x) => x.accent)).toEqual([true, false, false, false, true, false, false, false]);
    expect(b[4]).toMatchObject({ bar: 2, beat: 1, seconds: 2 });
  });
  it("rentang di tengah antar ketukan", () => {
    expect(beatsInRange(g, 0.1, 0.4)).toEqual([]);
  });
  it("tempo berubah: waktu ketukan mengikuti", () => {
    const m = createTempoMap({ ...base, tempoMap: [{ count: 4, bpm: 60 }] });
    const b = beatsInRange(m, 0, 8);
    expect(b.map((x) => x.seconds)).toEqual([0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 7]);
  });
  it("time signature berubah menggeser aksen", () => {
    const m = createTempoMap({ ...base, tempoMap: [{ count: 4, bpm: 120, timeSignature: { beats: 3, unit: 4 } }] });
    const accents = beatsInRange(m, 0, 5.6).filter((b) => b.accent).map((b) => b.count);
    expect(accents).toEqual([0, 4, 7, 10]);
  });
  it("tidak menghasilkan ketukan sebelum count 0", () => {
    expect(beatsInRange(g, -3, 0.6).map((b) => b.count)).toEqual([0, 1]);
  });
});

describe("BeatScheduler", () => {
  it("jendela berurutan tidak menggandakan atau melewatkan ketukan", () => {
    const m = createTempoMap({ ...base, tempoMap: [{ count: 5, bpm: 90 }] });
    const s = new BeatScheduler(m);
    s.reset(0);
    const got: number[] = [];
    for (let h = 0.1; h < 8; h += 0.1) got.push(...s.collect(h).map((b) => b.count));
    const expected = beatsInRange(m, 0, 7.95).map((b) => b.count);
    expect(got.slice(0, expected.length)).toEqual(expected);
    expect(new Set(got).size).toBe(got.length);
  });
  it("jendela yang tumpang tindih tidak menggandakan", () => {
    const s = new BeatScheduler(createTempoMap(base));
    s.reset(0);
    expect(s.collect(1.2).map((b) => b.count)).toEqual([0, 1, 2]);
    expect(s.collect(1.2)).toEqual([]);
    expect(s.collect(1.6).map((b) => b.count)).toEqual([3]);
  });
  it("reset (seek) mengulang dari ketukan berikut posisi baru", () => {
    const s = new BeatScheduler(createTempoMap(base));
    s.reset(0);
    s.collect(10);
    s.reset(2.2); // count 4.4 -> ketukan 5
    expect(s.collect(3.2).map((b) => b.count)).toEqual([5, 6]);
  });
});
