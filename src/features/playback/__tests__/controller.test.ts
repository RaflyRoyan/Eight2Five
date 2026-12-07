import { beforeEach, describe, expect, it } from "vitest";
import type { MetronomeEngine, MetronomeFeed } from "../metronome";
import type { ClockSource } from "../../../core/contracts";
import type { Positions, Show } from "../../../core/model";
import { useEditor } from "../../../store/editor";
import { isEditingLocked, usePlayback } from "../../../store/slots/playback";
import { PlaybackController } from "../controller";
import { isSpaceReserved } from "../keys";

class Src implements ClockSource {
  t = 10;
  nowSeconds() {
    return this.t;
  }
}

class FakeMetronome implements MetronomeEngine {
  running = false;
  resets = 0;
  volume = -1;
  start(_g: unknown, _f: MetronomeFeed) {
    this.running = true;
  }
  stop() {
    this.running = false;
  }
  reset() {
    this.resets++;
  }
  setGrid() {}
  setVolume(v: number) {
    this.volume = v;
  }
}

function setup() {
  useEditor.getState().newShow();
  const show: Show = {
    ...useEditor.getState().show,
    tempo: 120,
    sets: [
      { id: "a", name: "1", startCount: 0, durationCounts: 8, positions: { p: { x: 0, y: 0 } } },
      { id: "b", name: "2", startCount: 8, durationCounts: 8, positions: { p: { x: 16, y: 0 } } },
    ],
  };
  const src = new Src();
  let cb: (() => void) | null = null;
  const metronome = new FakeMetronome();
  const c = new PlaybackController({
    source: src,
    getShow: () => show,
    requestFrame: (f) => {
      cb = f;
      return 1;
    },
    cancelFrame: () => {
      cb = null;
    },
    metronome,
  });
  /** Majukan waktu dan jalankan satu frame rAF jika terjadwal. */
  const advance = (sec: number) => {
    src.t += sec;
    const f = cb;
    cb = null;
    f?.();
  };
  return { c, src, advance, metronome, hasFrame: () => cb !== null };
}

beforeEach(() => usePlayback.setState({ status: "stopped", count: 0, speed: 1, loop: false, metronome: { enabled: false, volume: 0.5 } }));

describe("PlaybackController: status konsisten dengan editor lock", () => {
  it("play -> playing (editor terkunci), pause -> paused, stop -> stopped di count 0", () => {
    const { c, advance } = setup();
    expect(isEditingLocked()).toBe(false);
    c.play();
    expect(usePlayback.getState().status).toBe("playing");
    expect(isEditingLocked()).toBe(true);
    advance(1);
    c.pause();
    expect(usePlayback.getState().status).toBe("paused");
    expect(usePlayback.getState().count).toBeCloseTo(2);
    expect(isEditingLocked()).toBe(true);
    c.stop();
    expect(usePlayback.getState()).toMatchObject({ status: "stopped", count: 0 });
    expect(isEditingLocked()).toBe(false);
  });

  it("scrub dari stopped dan dari playing = paused", () => {
    const { c, hasFrame } = setup();
    c.scrubTo(5);
    expect(usePlayback.getState()).toMatchObject({ status: "paused", count: 5 });
    c.play();
    c.scrubTo(9);
    expect(usePlayback.getState()).toMatchObject({ status: "paused", count: 9 });
    expect(hasFrame()).toBe(false);
  });

  it("seek saat playing tetap playing", () => {
    const { c } = setup();
    c.play();
    c.seek(6);
    expect(usePlayback.getState().status).toBe("playing");
  });

  it("mencapai akhir: paused di count akhir", () => {
    const { c, advance } = setup();
    c.play();
    advance(100);
    expect(usePlayback.getState()).toMatchObject({ status: "paused", count: 16 });
  });

  it("loop: tetap playing melewati akhir", () => {
    const { c, advance, metronome } = setup();
    c.setLoop(true);
    c.play();
    const before = metronome.resets;
    advance(9); // 18 count -> wrap ke 2
    expect(usePlayback.getState().status).toBe("playing");
    expect(metronome.resets).toBe(before + 1);
  });
});

describe("PlaybackController: frame imperatif dan throttle UI", () => {
  it("listener menerima posisi tiap frame; store.count di-throttle ~10 Hz", () => {
    const { c, advance } = setup();
    const frames: Array<[Positions, number]> = [];
    c.subscribe((p, n) => frames.push([p, n]));
    c.play();
    const base = frames.length;
    const pushedAt: number[] = [];
    usePlayback.subscribe((s, prev) => {
      if (s.count !== prev.count) pushedAt.push(s.count);
    });
    for (let i = 0; i < 12; i++) advance(1 / 60); // 12 frame = 0.2 s
    expect(frames.length - base).toBe(12);
    expect(pushedAt.length).toBeLessThanOrEqual(2);
    expect(pushedAt.length).toBeGreaterThanOrEqual(1);
    const last = frames[frames.length - 1];
    expect(last[1]).toBeCloseTo(0.4); // 0.2 s * 2 count/s
    expect(last[0].p.x).toBeCloseTo(0.8);
  });

  it("unsubscribe berhenti menerima", () => {
    const { c } = setup();
    let n = 0;
    const off = c.subscribe(() => n++);
    c.seek(2);
    off();
    c.seek(3);
    expect(n).toBe(1);
  });
});

describe("PlaybackController: kecepatan dan metronom", () => {
  it("setSpeed menyimpan ke store dan tidak melompat", () => {
    const { c, advance } = setup();
    c.play();
    advance(1);
    c.setSpeed(2);
    expect(usePlayback.getState().speed).toBe(2);
    expect(c.clock.count()).toBeCloseTo(2);
    c.setSpeed(99);
    expect(usePlayback.getState().speed).toBe(2);
  });

  it("metronom jalan hanya saat playing dan enabled", () => {
    const { c, metronome } = setup();
    c.play();
    expect(metronome.running).toBe(false);
    c.setMetronome({ enabled: true });
    expect(metronome.running).toBe(true);
    c.pause();
    expect(metronome.running).toBe(false);
    c.play();
    expect(metronome.running).toBe(true);
    c.stop();
    expect(metronome.running).toBe(false);
  });

  it("volume di-clamp dan diteruskan", () => {
    const { c, metronome } = setup();
    c.setMetronome({ volume: 3 });
    expect(usePlayback.getState().metronome.volume).toBe(1);
    expect(metronome.volume).toBe(1);
  });
});

describe("isSpaceReserved", () => {
  const el = (tagName: string, extra: object = {}) => ({ tagName, ...extra }) as unknown as EventTarget;
  it("input teks/textarea/select/button ya; range/body tidak", () => {
    expect(isSpaceReserved(el("INPUT", { type: "text" }))).toBe(true);
    expect(isSpaceReserved(el("TEXTAREA"))).toBe(true);
    expect(isSpaceReserved(el("SELECT"))).toBe(true);
    expect(isSpaceReserved(el("BUTTON"))).toBe(true);
    expect(isSpaceReserved(el("DIV", { isContentEditable: true }))).toBe(true);
    expect(isSpaceReserved(el("INPUT", { type: "range" }))).toBe(false);
    expect(isSpaceReserved(el("BODY"))).toBe(false);
    expect(isSpaceReserved(null)).toBe(false);
  });
});
