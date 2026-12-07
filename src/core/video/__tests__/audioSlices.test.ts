import { describe, expect, it } from "vitest";
import { audioChunkAt, audioChunkCount, fillAudioChunk, totalAudioSamples, type AudioSourceData } from "../audioSlices";

const SR = 1000;
const ramp = (n: number): AudioSourceData => ({ sampleRate: SR, channels: [Float32Array.from({ length: n }, (_, i) => i + 1)] });
const chunk = (start: number, len: number) => ({ index: 0, startSample: start, length: len, timestampUs: 0 });

describe("potongan audio", () => {
  it("rencana chunk: jumlah, panjang terakhir, timestamp", () => {
    const total = totalAudioSamples(2.5, 48000);
    expect(total).toBe(120000);
    expect(audioChunkCount(total, 1024)).toBe(118);
    const last = audioChunkAt(117, total, 48000, 1024);
    expect(last.length).toBe(120000 - 117 * 1024);
    expect(audioChunkAt(1, total, 48000, 1024).timestampUs).toBe(Math.round((1024 * 1e6) / 48000));
  });

  it("offset 0: salin langsung, mono diduplikasi ke 2 kanal", () => {
    const [l, r] = fillAudioChunk(ramp(100), 0, chunk(10, 5), SR);
    expect(Array.from(l)).toEqual([11, 12, 13, 14, 15]);
    expect(Array.from(r)).toEqual(Array.from(l));
  });

  it("offset positif: audio mulai lebih awal (audioTime = t + offset)", () => {
    const [l] = fillAudioChunk(ramp(100), 0.02, chunk(0, 3), SR); // offset 20 sampel
    expect(Array.from(l)).toEqual([21, 22, 23]);
  });

  it("offset negatif: hening dulu, lalu audio mulai dari awal", () => {
    const [l] = fillAudioChunk(ramp(100), -0.003, chunk(0, 6), SR);
    expect(Array.from(l)).toEqual([0, 0, 0, 1, 2, 3]);
  });

  it("audio lebih pendek: padding hening setelah akhir", () => {
    const [l] = fillAudioChunk(ramp(4), 0, chunk(2, 5), SR);
    expect(Array.from(l)).toEqual([3, 4, 0, 0, 0]);
  });

  it("audio lebih panjang: potong (hanya panjang chunk diambil)", () => {
    const [l] = fillAudioChunk(ramp(1000), 0, chunk(0, 4), SR);
    expect(l.length).toBe(4);
  });

  it("offset positif melewati akhir audio: semua hening", () => {
    const [l] = fillAudioChunk(ramp(10), 1, chunk(0, 4), SR);
    expect(Array.from(l)).toEqual([0, 0, 0, 0]);
  });

  it("stereo dipertahankan; >2 kanal hanya dua pertama; sumber kosong = hening", () => {
    const src: AudioSourceData = { sampleRate: SR, channels: [Float32Array.of(1, 2), Float32Array.of(5, 6), Float32Array.of(9, 9)] };
    const out = fillAudioChunk(src, 0, chunk(0, 2), SR);
    expect(out.length).toBe(2);
    expect(Array.from(out[1])).toEqual([5, 6]);
    expect(Array.from(fillAudioChunk({ sampleRate: SR, channels: [] }, 0, chunk(0, 3), SR)[0])).toEqual([0, 0, 0]);
  });

  it("laju sampel beda: nearest-sample", () => {
    const src: AudioSourceData = { sampleRate: 2000, channels: [Float32Array.from({ length: 100 }, (_, i) => i)] };
    const [l] = fillAudioChunk(src, 0, chunk(0, 3), 1000);
    expect(Array.from(l)).toEqual([0, 2, 4]);
  });
});
