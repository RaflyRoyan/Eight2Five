import { describe, expect, it } from "vitest";
import { createTempoMap } from "../../tempo";
import { countToX, fitView, followPlayhead, panBy, tickStep, visibleEndCount, waveformColumns, xToCount, zoomAt } from "../waveformView";

const W = 1000;

describe("pemetaan count <-> piksel", () => {
  it("fitView memuat seluruh pertunjukan", () => {
    const v = fitView(64, W);
    expect(countToX(v, 0)).toBe(0);
    expect(countToX(v, 64)).toBeCloseTo(W);
    expect(xToCount(v, countToX(v, 17.5))).toBeCloseTo(17.5);
  });
  it("zoomAt mempertahankan count di bawah kursor", () => {
    const v = fitView(64, W);
    const z = zoomAt(v, 400, 4, 64, W);
    expect(xToCount(z, 400)).toBeCloseTo(xToCount(v, 400));
    expect(z.countsPerPixel).toBeCloseTo(v.countsPerPixel / 4);
  });
  it("zoom-out tidak melewati fit; zoom-in dibatasi minimum", () => {
    const v = fitView(64, W);
    expect(zoomAt(v, 10, 0.1, 64, W)).toEqual(v);
    expect(zoomAt(v, 10, 1e9, 64, W).countsPerPixel).toBeGreaterThan(0);
  });
  it("zoom di tepi tidak keluar rentang 0..total", () => {
    const z = zoomAt(fitView(64, W), 999, 8, 64, W);
    expect(z.startCount).toBeGreaterThanOrEqual(0);
    expect(visibleEndCount(z, W)).toBeLessThanOrEqual(64 + 1e-9);
  });
  it("panBy di-clamp", () => {
    const z = zoomAt(fitView(64, W), 0, 4, 64, W);
    expect(panBy(z, -500, 64, W).startCount).toBe(0);
    expect(visibleEndCount(panBy(z, 1e6, 64, W), W)).toBeCloseTo(64);
  });
  it("followPlayhead hanya bergeser bila di luar viewport", () => {
    const z = zoomAt(fitView(64, W), 0, 4, 64, W); // 0..16
    expect(followPlayhead(z, 8, 64, W)).toBe(z);
    const f = followPlayhead(z, 20, 64, W);
    expect(f.startCount).toBeLessThan(20);
    expect(visibleEndCount(f, W)).toBeGreaterThan(20);
  });
  it("tickStep pangkat dua, minimal 1, jarak piksel terpenuhi", () => {
    const v = fitView(64, W); // 0.064 count/px
    const s = tickStep(v, 50);
    expect(s).toBeGreaterThanOrEqual(1);
    expect(s / v.countsPerPixel).toBeGreaterThanOrEqual(50);
    expect(Math.log2(s) % 1).toBe(0);
    expect(tickStep({ startCount: 0, countsPerPixel: 0.001 }, 50)).toBe(1);
  });
});

describe("waveformColumns", () => {
  // 100 bin/detik, durasi 4 detik; nilai bin = indeks/400 sebagai tanda posisi
  const bins = 400;
  const peaks = new Float32Array(bins * 2);
  for (let i = 0; i < bins; i++) {
    peaks[i * 2] = -(i + 1) / bins;
    peaks[i * 2 + 1] = (i + 1) / bins;
  }
  const tempo = createTempoMap({ tempo: 120, timeSignature: { beats: 4, unit: 4 }, tempoMap: [] }); // 0.5 s per count

  it("jumlah kolom = lebar; tanpa offset kolom awal = awal audio", () => {
    const v = { startCount: 0, countsPerPixel: 0.01 }; // 0.005 s per px
    const c = waveformColumns(peaks, 100, tempo, 0, v, 100);
    expect(c.length).toBe(200);
    expect(c[1]).toBeLessThan(0.05);
    expect(c[199]).toBeGreaterThan(c[1]);
  });
  it("offset negatif: awal tampilan kosong (NaN) sampai audio mulai", () => {
    const v = { startCount: 0, countsPerPixel: 0.01 };
    const c = waveformColumns(peaks, 100, tempo, -0.25, v, 100); // audio mulai di 0.25 s = px 50
    expect(Number.isNaN(c[0])).toBe(true);
    expect(Number.isNaN(c[40 * 2])).toBe(true);
    expect(Number.isNaN(c[60 * 2])).toBe(false);
  });
  it("offset positif menggeser audio ke kiri (count 0 jatuh di tengah audio)", () => {
    const v = { startCount: 0, countsPerPixel: 0.01 };
    const a = waveformColumns(peaks, 100, tempo, 0, v, 10);
    const b = waveformColumns(peaks, 100, tempo, 1, v, 10);
    expect(b[1]).toBeGreaterThan(a[1]); // 1 detik lebih jauh ke dalam audio
  });
  it("audio habis -> NaN di sisi kanan", () => {
    const v = { startCount: 7, countsPerPixel: 0.01 }; // 3.5 s .. mulai, audio 4 s
    const c = waveformColumns(peaks, 100, tempo, 0, v, 200);
    expect(Number.isNaN(c[0])).toBe(false);
    expect(Number.isNaN(c[199 * 2])).toBe(true);
  });
  it("tempo berubah memetakan kolom lewat TempoMap", () => {
    const t2 = createTempoMap({ tempo: 120, timeSignature: { beats: 4, unit: 4 }, tempoMap: [{ count: 4, bpm: 60 }] }); // count 4 = 2 s, lalu 1 s/count
    const v = { startCount: 0, countsPerPixel: 0.01 };
    const c = waveformColumns(peaks, 100, t2, 0, v, 800); // 8 count = 2 s + 4 s > 4 s
    expect(Number.isNaN(c[(300) * 2])).toBe(false); // 3 count = 1.5 s
    expect(Number.isNaN(c[(799) * 2])).toBe(true); // 7.99 count = 5.99 s > 4 s
  });
});
