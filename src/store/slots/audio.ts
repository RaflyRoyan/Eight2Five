import { create } from "zustand";
import type { AudioTrack } from "../../core/contracts";

/** Slot milik Paket B. Referensi persisten ada di Show.audio; ini state runtime (hasil decode). */
interface AudioState {
  track: AudioTrack | null;
  status: "none" | "loading" | "ready" | "missing" | "error";
  error: string | null;
  set(patch: Partial<Omit<AudioState, "set">>): void;
}

export const useAudio = create<AudioState>((set) => ({
  track: null,
  status: "none",
  error: null,
  set: (patch) => set(patch),
}));
