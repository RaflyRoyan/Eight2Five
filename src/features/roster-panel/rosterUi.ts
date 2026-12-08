import { create } from "zustand";

/** Pesan hasil impor/ekspor untuk panel (bukan bagian dokumen). */
export const useRosterUi = create<{ notice: string | null; setNotice(n: string | null): void }>((set) => ({
  notice: null,
  setNotice: (notice) => set({ notice }),
}));
