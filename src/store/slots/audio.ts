import { create } from "zustand";
import type { AudioTrack } from "../../core/contracts";

/** Slot milik Paket B. Referensi persisten ada di Show.audio; ini state runtime (hasil decode). */
interface AudioState {
  track: AudioTrack | null;
  status: "none" | "loading" | "ready" | "missing" | "error";
  error: string | null;
  /** Path file yang berhasil dibuka (hasil resolusi relatif/absolut). */
  resolvedPath: string | null;
  /** Dialog relink perlu ditampilkan (file hilang / izin ditolak). Ditutup pengguna = false sampai Show.audio berubah. */
  relinkPrompt: boolean;
  set(patch: Partial<Omit<AudioState, "set">>): void;
}

export const useAudio = create<AudioState>((set) => ({
  track: null,
  status: "none",
  error: null,
  resolvedPath: null,
  relinkPrompt: false,
  set: (patch) => set(patch),
}));
