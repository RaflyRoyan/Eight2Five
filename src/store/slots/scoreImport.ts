import { create } from "zustand";
import type { ScoreImport } from "../../core/score";

interface ScoreImportState {
  open: boolean;
  fileName: string;
  data: ScoreImport | null;
  show(fileName: string, data: ScoreImport): void;
  close(): void;
}

export const useScoreImport = create<ScoreImportState>((set) => ({
  open: false,
  fileName: "",
  data: null,
  show: (fileName, data) => set({ open: true, fileName, data }),
  close: () => set({ open: false, data: null }),
}));
