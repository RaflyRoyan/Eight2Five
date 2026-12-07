import { describe, expect, it } from "vitest";
import { binCountFor, computeTrackPeaks, downsamplePeaks, peaksInRange } from "../peaks";

describe("downsamplePeaks", () => {
  it("panjang = bin*2 dan min/max per bin benar", () => {
    const x = Float32Array.from([0, 0.5, -0.25, 0.1, -1, 0.2, 0.3, 0.9]);
    const p = downsamplePeaks([x], 2);
    expect(p.length).toBe(4);
    expect(Array.from(p)).toEqual([-0.25, 0.5, -1, 0.9].map((v) => Math.fround(v)));
  });
  it("beberapa kanal digabung", () => {
    const p = downsamplePeaks([[0.1, 0.2], [-0.5, 0.9]], 1);
    expect(p[0]).toBeCloseTo(-0.5);
    expect(p[1]).toBeCloseTo(0.9);
  });
  it("input kosong atau tanpa kanal -> nol", () => {
    expect(Array.from(downsamplePeaks([], 3))).toEqual([0, 0, 0, 0, 0, 0]);
    expect(Array.from(downsamplePeaks([new Float32Array(0)], 2))).toEqual([0, 0, 0, 0]);
  });
  it("binCount 0 atau negatif -> kosong", () => {
    expect(downsamplePeaks([[1, 2]], 0).length).toBe(0);
    expect(downsamplePeaks([[1, 2]], -4).length).toBe(0);
  });
  it("input lebih pendek dari bin: tanpa lubang, nilai terdekat", () => {
    const p = downsamplePeaks([[0.5, -0.5]], 6);
    expect(p.length).toBe(12);
    for (let b = 0; b < 6; b++) expect(p[b * 2]).toBeLessThanOrEqual(p[b * 2 + 1]);
    expect(p[1]).toBeCloseTo(0.5);
    expect(p[11]).toBeCloseTo(-0.5);
  });
  it("satu sampel", () => {
    const p = downsamplePeaks([[0.7]], 1);
    expect(p[0]).toBeCloseTo(0.7);
    expect(p[1]).toBeCloseTo(0.7);
  });
  it("seluruh bin mencakup semua sampel (global min/max terjaga)", () => {
    const x = Array.from({ length: 1000 }, (_, i) => Math.sin(i / 7));
    const p = downsamplePeaks([x], 37);
    expect(Math.min(...Array.from(p).filter((_, i) => i % 2 === 0))).toBeCloseTo(Math.min(...x), 5);
    expect(Math.max(...Array.from(p).filter((_, i) => i % 2 === 1))).toBeCloseTo(Math.max(...x), 5);
  });
});

describe("binCountFor / computeTrackPeaks", () => {
  it("durasi 0 -> 0 bin; durasi kecil -> minimal 1", () => {
    expect(binCountFor(0)).toBe(0);
    expect(binCountFor(0.0001)).toBe(1);
    expect(binCountFor(2, 100)).toBe(200);
  });
  it("computeTrackPeaks", () => {
    expect(computeTrackPeaks([new Float32Array(100)], 1, 10).length).toBe(20);
  });
});

describe("peaksInRange", () => {
  const peaks = Float32Array.from([-1, 1, -0.5, 0.5, -0.2, 0.2, -0.1, 0.1]); // 4 bin @ 4/detik
  it("rentang di dalam", () => {
    expect(peaksInRange(peaks, 4, 0, 0.5)).toEqual([-1, 1]);
    expect(peaksInRange(peaks, 4, 0.5, 1)).toEqual([Math.fround(-0.2), Math.fround(0.2)]);
  });
  it("sempit (< 1 bin) tetap ambil satu bin", () => {
    expect(peaksInRange(peaks, 4, 0.3, 0.31)![1]).toBeCloseTo(0.5);
  });
  it("di luar audio -> null", () => {
    expect(peaksInRange(peaks, 4, -2, -1)).toBeNull();
    expect(peaksInRange(peaks, 4, 1, 2)).toBeNull();
    expect(peaksInRange(new Float32Array(0), 4, 0, 1)).toBeNull();
  });
  it("sebagian di luar tetap hitung bagian dalam", () => {
    expect(peaksInRange(peaks, 4, -1, 0.25)).toEqual([-1, 1]);
  });
});
