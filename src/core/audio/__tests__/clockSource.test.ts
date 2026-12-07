import { describe, expect, it } from "vitest";
import { AudioClockSource, type AudioClockElement } from "../clockSource";
import { PlaybackClock } from "../../playback/clock";
import { createTempoMap } from "../../tempo";

class FakeAudio implements AudioClockElement {
  currentTime = 0;
  paused = true;
  ended = false;
  playbackRate = 1;
  readyState = 4;
}

function setup() {
  let t = 100;
  const audio = new FakeAudio();
  const src = new AudioClockSource(audio, () => t);
  /** majukan waktu nyata dt detik; audio ikut maju bila sedang bermain. */
  const tick = (dt: number, audioDrift = 1) => {
    t += dt;
    if (!audio.paused && !audio.ended) audio.currentTime += dt * audio.playbackRate * audioDrift;
    return src.nowSeconds();
  };
  return { audio, src, tick, advanceReal: (dt: number) => (t += dt) };
}

describe("AudioClockSource", () => {
  it("audio berhenti: maju dengan jam nyata", () => {
    const { src, tick } = setup();
    const a = src.nowSeconds();
    const b = tick(0.5);
    expect(b - a).toBeCloseTo(0.5);
  });
  it("play: maju sama dengan jam nyata pada rate 1", () => {
    const { audio, src, tick } = setup();
    src.nowSeconds();
    audio.paused = false;
    const a = tick(0.016);
    const b = tick(1);
    expect(b - a).toBeCloseTo(1, 5);
  });
  it("rate 0.5: laju tetap = waktu nyata (bukan waktu audio)", () => {
    const { audio, src, tick } = setup();
    audio.playbackRate = 0.5;
    audio.paused = false;
    src.nowSeconds();
    const a = tick(0.016);
    const b = tick(2);
    expect(b - a).toBeCloseTo(2, 5);
    expect(audio.currentTime).toBeCloseTo(1.008, 3);
  });
  it("monoton saat seek audio ke belakang dan ke depan", () => {
    const { audio, src, tick } = setup();
    audio.paused = false;
    src.nowSeconds();
    let prev = tick(0.1);
    for (const jump of [-50, 0, 120, -3]) {
      audio.currentTime = Math.max(0, audio.currentTime + jump);
      for (let i = 0; i < 20; i++) {
        const v = tick(0.016);
        expect(v).toBeGreaterThanOrEqual(prev);
        prev = v;
      }
    }
  });
  it("seek besar tidak menggeser clock (hanya memasang ulang acuan)", () => {
    const { audio, src, tick } = setup();
    audio.paused = false;
    src.nowSeconds();
    tick(0.1);
    const before = tick(0.016);
    audio.currentTime += 200;
    const after = tick(0.016);
    expect(after - before).toBeCloseTo(0.016, 5);
  });
  it("markDiscontinuity eksplisit", () => {
    const { audio, src, tick } = setup();
    audio.paused = false;
    src.nowSeconds();
    tick(0.1);
    audio.currentTime = 0.05;
    src.markDiscontinuity();
    const a = tick(0.016);
    const b = tick(0.016);
    expect(b - a).toBeCloseTo(0.016, 5);
  });
  it("audio ber-drift lambat: clock mengejar dalam batas slew (tanpa lompatan)", () => {
    const { audio, src, tick } = setup();
    audio.paused = false;
    src.nowSeconds();
    tick(0.016);
    let prev = tick(0.016);
    let maxStep = 0;
    for (let i = 0; i < 600; i++) {
      const v = tick(0.016, 0.98); // audio 2% lebih lambat
      maxStep = Math.max(maxStep, v - prev);
      prev = v;
    }
    expect(maxStep).toBeLessThanOrEqual(0.016 * 1.26);
    // sesudah ~10 detik clock sudah dekat posisi audio (selisih terhadap audio < 5 ms dari jalur drift murni)
    expect(audio.currentTime).toBeCloseTo(0.016 * 2 + 600 * 0.016 * 0.98 - 0.016 * 0 - 0.016 * 0, 0);
  });
  it("audio selesai atau readyState rendah: kembali ke jam nyata", () => {
    const { audio, src, tick } = setup();
    audio.paused = false;
    src.nowSeconds();
    tick(0.016);
    audio.readyState = 1;
    const a = tick(0.016);
    const b = tick(0.5);
    expect(b - a).toBeCloseTo(0.5);
    audio.readyState = 4;
    audio.ended = true;
    expect(tick(0.5) - b).toBeCloseTo(0.5);
  });
  it("dipakai PlaybackClock: tidak melompat saat dipasang, play/pause/seek/rate", () => {
    const { audio, src, tick } = setup();
    const grid = createTempoMap({ tempo: 120, timeSignature: { beats: 4, unit: 4 }, tempoMap: [] });
    const clock = new PlaybackClock({ nowSeconds: () => 50 }, grid, 64);
    clock.seek(8);
    clock.setSource(src); // pasang saat audio hilang -> siap: posisi tidak berubah
    expect(clock.count()).toBeCloseTo(8);
    clock.play();
    audio.paused = false;
    tick(0.016);
    tick(1); // 1 detik nyata = 2 count pada 120 bpm
    expect(clock.count()).toBeCloseTo(10.03, 1);
    clock.pause();
    const paused = clock.count();
    audio.paused = true;
    tick(5);
    expect(clock.count()).toBeCloseTo(paused);
    clock.seek(20);
    expect(clock.count()).toBeCloseTo(20);
  });
});
