import { describe, expect, it } from "vitest";
import { PEAKS_PER_SECOND, detectTempo } from "../index";

/** Puncak sintetis: klik (amplitudo 1, 12 ms) pada ketukan, aksen setiap 4, derau kecil deterministik. */
function clickTrack(bpm: number, firstBeat: number, seconds: number, opts: { noise?: number; accentEvery?: number } = {}): Float32Array {
  const bins = Math.floor(seconds * PEAKS_PER_SECOND);
  const peaks = new Float32Array(bins * 2);
  let seed = 12345;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const noise = opts.noise ?? 0.03;
  for (let i = 0; i < bins; i++) {
    const a = noise * rnd();
    peaks[i * 2] = -a;
    peaks[i * 2 + 1] = a;
  }
  const period = 60 / bpm;
  let beat = 0;
  for (let t = firstBeat; t < seconds; t += period, beat++) {
    const amp = opts.accentEvery && beat % opts.accentEvery === 0 ? 1 : opts.accentEvery ? 0.6 : 0.9;
    const s = Math.round(t * PEAKS_PER_SECOND);
    for (let i = s; i < Math.min(bins, s + 5); i++) {
      peaks[i * 2] = -amp;
      peaks[i * 2 + 1] = amp;
    }
  }
  return peaks;
}

describe("detectTempo", () => {
  for (const [bpm, first] of [[120, 0.5], [128, 0.37], [96, 0.12], [150, 0.2]] as const) {
    it(`mendeteksi ${bpm} BPM dengan ketukan pertama ${first}s`, () => {
      const r = detectTempo(clickTrack(bpm, first, 40))!;
      expect(r).not.toBeNull();
      expect(Math.abs(r.bpm - bpm)).toBeLessThan(1);
      expect(Math.abs(r.firstBeatSeconds - first)).toBeLessThan(0.03);
      expect(r.confidence).toBeGreaterThan(0.4);
    });
  }

  it("tahan aksen 4/4 (ketukan lemah-kuat bergantian)", () => {
    const r = detectTempo(clickTrack(110, 0.3, 40, { accentEvery: 4 }))!;
    expect(Math.abs(r.bpm - 110)).toBeLessThan(1);
    expect(Math.abs(r.firstBeatSeconds - 0.3) % (60 / 110)).toBeLessThan(0.03);
  });

  it("sinyal diam atau terlalu pendek menghasilkan null", () => {
    expect(detectTempo(new Float32Array(PEAKS_PER_SECOND * 2 * 30))).toBeNull();
    expect(detectTempo(clickTrack(120, 0.5, 2))).toBeNull();
  });

  it("derau murni berkeyakinan rendah atau null", () => {
    const noise = clickTrack(120, 99, 30, { noise: 0.5 }); // tanpa klik (mulai di luar rentang)
    const r = detectTempo(noise);
    expect(r === null || r.confidence < 0.5).toBe(true);
  });

  it("batas BPM dihormati", () => {
    const r = detectTempo(clickTrack(80, 0.2, 40), PEAKS_PER_SECOND, { minBpm: 70, maxBpm: 100 })!;
    expect(Math.abs(r.bpm - 80)).toBeLessThan(1);
  });
});
