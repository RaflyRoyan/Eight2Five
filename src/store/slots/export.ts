import { create } from "zustand";

/** Slot milik Paket E (PDF) dan F (video): progres dan pembatalan. */
export type ExportJob = "pdf" | "video";

interface ExportState {
  running: ExportJob | null;
  /** 0..1 */
  progress: number;
  etaSeconds: number | null;
  error: string | null;
  cancelRequested: boolean;
  set(patch: Partial<Omit<ExportState, "set">>): void;
}

export const useExport = create<ExportState>((set) => ({
  running: null,
  progress: 0,
  etaSeconds: null,
  error: null,
  cancelRequested: false,
  set: (patch) => set(patch),
}));
