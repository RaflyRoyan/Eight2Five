import { create } from "zustand";
import type { PlaybackStatus } from "../../core/contracts";

/** Slot milik Paket A. Posisi per frame TIDAK disimpan di sini (dihitung dan dirender imperatif). */
interface PlaybackState {
  status: PlaybackStatus;
  /** Count terkini; diperbarui hanya untuk UI (throttle), bukan per frame render kanvas. */
  count: number;
  speed: number;
  loop: boolean;
  metronome: { enabled: boolean; volume: number };
  set(patch: Partial<Omit<PlaybackState, "set">>): void;
}

export const usePlayback = create<PlaybackState>((set) => ({
  status: "stopped",
  count: 0,
  speed: 1,
  loop: false,
  metronome: { enabled: false, volume: 0.5 },
  set: (patch) => set(patch),
}));

/** Editor read-only selama playback berjalan atau dijeda. */
export const isEditingLocked = (): boolean => usePlayback.getState().status !== "stopped";
