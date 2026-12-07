import { describe, expect, it } from "vitest";
import { isSpeedAudible, planAudioSync, type SyncInput } from "../sync";

const base: SyncInput = { clockPlaying: true, expected: 10, durationSeconds: 100, audioPaused: false, audioCurrent: 10, speed: 1 };

describe("planAudioSync", () => {
  it("playing dan sinkron: tidak ada tindakan selain play", () => {
    expect(planAudioSync(base)).toEqual({ seekTo: null, transport: "play", rate: 1, muted: false });
  });
  it("playing tetapi audio masih berhenti: seek ke expected lalu play", () => {
    expect(planAudioSync({ ...base, audioPaused: true, audioCurrent: 0 })).toMatchObject({ seekTo: 10, transport: "play" });
  });
  it("drift besar -> seek; drift kecil -> tidak", () => {
    expect(planAudioSync({ ...base, audioCurrent: 10.5 }).seekTo).toBe(10);
    expect(planAudioSync({ ...base, audioCurrent: 10.03 }).seekTo).toBeNull();
  });
  it("settling menahan seek paksa", () => {
    expect(planAudioSync({ ...base, audioCurrent: 9, settling: true }).seekTo).toBeNull();
    expect(planAudioSync({ ...base, audioPaused: true, audioCurrent: 9, settling: true }).seekTo).toBe(10);
  });
  it("offset negatif (expected < 0): audio dijeda sampai waktunya, tanpa seek", () => {
    expect(planAudioSync({ ...base, expected: -1.5, audioPaused: true, audioCurrent: 0 })).toMatchObject({ seekTo: null, transport: null });
    expect(planAudioSync({ ...base, expected: -1.5, audioPaused: false })).toMatchObject({ transport: "pause" });
  });
  it("lewat akhir audio: dijeda", () => {
    expect(planAudioSync({ ...base, expected: 100.2 })).toMatchObject({ transport: "pause", seekTo: null });
  });
  it("tidak playing: jeda dan posisikan di expected (scrub/seek)", () => {
    expect(planAudioSync({ ...base, clockPlaying: false, audioCurrent: 3 })).toMatchObject({ seekTo: 10, transport: "pause" });
    expect(planAudioSync({ ...base, clockPlaying: false, audioPaused: true, audioCurrent: 10 })).toMatchObject({ seekTo: null, transport: null });
  });
  it("seek di-clamp ke dalam durasi", () => {
    expect(planAudioSync({ ...base, expected: 99.9999, audioPaused: true }).seekTo).toBeLessThan(100);
  });
  it("kecepatan 0.5x-1.5x terdengar, di luar dibisukan", () => {
    for (const s of [0.5, 0.75, 1, 1.25, 1.5]) expect(isSpeedAudible(s)).toBe(true);
    for (const s of [0.25, 2]) expect(isSpeedAudible(s)).toBe(false);
    expect(planAudioSync({ ...base, speed: 2 })).toMatchObject({ muted: true, rate: 2 });
    expect(planAudioSync({ ...base, speed: 1.5 })).toMatchObject({ muted: false, rate: 1.5 });
  });
});
