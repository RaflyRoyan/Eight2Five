import { describe, expect, it } from "vitest";
import type { ClockSource } from "../../contracts";
import { createTempoMap } from "../../tempo";
import { PlaybackClock } from "../clock";

class FakeSource implements ClockSource {
  t = 100;
  nowSeconds() {
    return this.t;
  }
  advance(s: number) {
    this.t += s;
  }
}
const base = { tempo: 120, timeSignature: { beats: 4, unit: 4 }, tempoMap: [] as { count: number; bpm: number }[] };
// 120 bpm: 2 count/detik. Akhir = 16 count = 8 detik.
const make = (tempoMap: { count: number; bpm: number }[] = []) => {
  const src = new FakeSource();
  const clock = new PlaybackClock(src, createTempoMap({ ...base, tempoMap }), 16);
  return { src, clock };
};

describe("PlaybackClock", () => {
  it("awal: stopped di count 0, waktu sumber tidak berpengaruh", () => {
    const { src, clock } = make();
    src.advance(50);
    expect(clock.update()).toMatchObject({ status: "stopped", count: 0 });
  });
  it("play maju mengikuti waktu sumber", () => {
    const { src, clock } = make();
    clock.play();
    src.advance(1);
    expect(clock.update()).toMatchObject({ status: "playing", count: 2 });
  });
  it("pause membekukan, play melanjutkan tanpa lompat", () => {
    const { src, clock } = make();
    clock.play();
    src.advance(1);
    clock.pause();
    src.advance(30);
    expect(clock.update()).toMatchObject({ status: "paused", count: 2 });
    clock.play();
    src.advance(0.5);
    expect(clock.update().count).toBeCloseTo(3);
  });
  it("stop kembali ke 0 dan stopped", () => {
    const { src, clock } = make();
    clock.play();
    src.advance(2);
    clock.stop();
    expect(clock.update()).toMatchObject({ status: "stopped", count: 0 });
    clock.play();
    src.advance(0.5);
    expect(clock.update().count).toBeCloseTo(1);
  });
  it("seek: dari stopped jadi paused; di-clamp; playing tetap playing", () => {
    const { src, clock } = make();
    clock.seek(6);
    expect(clock.update()).toMatchObject({ status: "paused", count: 6 });
    clock.seek(-4);
    expect(clock.update().count).toBe(0);
    clock.seek(999);
    expect(clock.update().count).toBe(16);
    clock.seek(4);
    clock.play();
    src.advance(1);
    clock.seek(10);
    expect(clock.update()).toMatchObject({ status: "playing", count: 10 });
    src.advance(0.5);
    expect(clock.update().count).toBeCloseTo(11);
  });
  it("kecepatan: skala waktu dan tidak melompat saat diubah", () => {
    const { src, clock } = make();
    clock.play();
    src.advance(1); // count 2
    clock.setSpeed(2);
    expect(clock.update().count).toBeCloseTo(2);
    src.advance(1); // +4 count
    expect(clock.update().count).toBeCloseTo(6);
    clock.setSpeed(0.25);
    src.advance(2); // +1 count
    expect(clock.update().count).toBeCloseTo(7);
  });
  it("kecepatan di-clamp 0.25..2", () => {
    const { clock } = make();
    clock.setSpeed(10);
    expect(clock.speed).toBe(2);
    clock.setSpeed(0);
    expect(clock.speed).toBe(0.25);
    clock.setSpeed(NaN);
    expect(clock.speed).toBe(1);
  });
  it("akhir tanpa loop: paused di count akhir, event ended; play mengulang dari awal", () => {
    const { src, clock } = make();
    clock.play();
    src.advance(100);
    expect(clock.update()).toMatchObject({ status: "paused", count: 16, event: "ended" });
    expect(clock.update().event).toBeNull();
    clock.play();
    src.advance(1);
    expect(clock.update()).toMatchObject({ status: "playing", count: 2 });
  });
  it("loop: kembali ke awal membawa sisa waktu", () => {
    const { src, clock } = make();
    clock.setLoop(true);
    clock.play();
    src.advance(9); // 18 count = 16 + 2
    const s = clock.update();
    expect(s).toMatchObject({ status: "playing", event: "wrapped" });
    expect(s.count).toBeCloseTo(2);
    src.advance(1);
    expect(clock.update().count).toBeCloseTo(4);
  });
  it("loop dengan rentang", () => {
    const { src, clock } = make();
    clock.setLoopRange([4, 8]);
    clock.setLoop(true);
    clock.seek(4);
    clock.play();
    src.advance(2.5); // 5 count dari 4 -> 9 -> wrap ke 5
    expect(clock.update().count).toBeCloseTo(5);
  });
  it("tempo berubah: count mengikuti peta tempo", () => {
    const { src, clock } = make([{ count: 4, bpm: 60 }]); // 4 count = 2 s, lalu 1 count/s
    clock.play();
    src.advance(2);
    expect(clock.update().count).toBeCloseTo(4);
    src.advance(1);
    expect(clock.update().count).toBeCloseTo(5);
  });
  it("setLoop saat playing tidak melompat", () => {
    const { src, clock } = make();
    clock.play();
    src.advance(1);
    clock.setLoop(true);
    expect(clock.update().count).toBeCloseTo(2);
  });
  it("setSource tidak melompat posisi", () => {
    const { src, clock } = make();
    clock.play();
    src.advance(1);
    const other = new FakeSource();
    other.t = 5;
    clock.setSource(other);
    expect(clock.update().count).toBeCloseTo(2);
    other.advance(1);
    expect(clock.update().count).toBeCloseTo(4);
    void src;
  });
  it("setTimeline mempertahankan count (di-clamp)", () => {
    const { src, clock } = make();
    clock.play();
    src.advance(2); // count 4
    clock.setTimeline(createTempoMap({ ...base, tempo: 60 }), 16);
    expect(clock.update().count).toBeCloseTo(4);
    clock.setTimeline(createTempoMap(base), 2);
    expect(clock.update().count).toBeCloseTo(2);
  });
});
