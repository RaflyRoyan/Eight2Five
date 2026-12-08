import { create } from "zustand";
import type { SetClip } from "../../core";

/** Buffer salin/tempel set. Hidup selama aplikasi terbuka, jadi bisa dipakai lintas file (buka file lain lalu tempel). */
export const useSetClipboard = create<{ clip: SetClip | null; setClip(c: SetClip | null): void }>((set) => ({
  clip: null,
  setClip: (clip) => set({ clip }),
}));
