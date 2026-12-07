import { create } from "zustand";

/** Slot milik Paket E (PDF) dan F (video): progres dan pembatalan. */
export type ExportJob = "pdf" | "video";

interface ExportState {
  /** Dialog export yang sedang terbuka (dibuka dari menu Berkas). */
  dialog: ExportJob | null;
  running: ExportJob | null;
  /** 0..1 */
  progress: number;
  etaSeconds: number | null;
  error: string | null;
  cancelRequested: boolean;
  set(patch: Partial<Omit<ExportState, "set">>): void;
  openDialog(job: ExportJob): void;
  closeDialog(): void;
}

export const useExport = create<ExportState>((set) => ({
  dialog: null,
  running: null,
  progress: 0,
  etaSeconds: null,
  error: null,
  cancelRequested: false,
  set: (patch) => set(patch),
  openDialog: (job) => set({ dialog: job }),
  closeDialog: () => set({ dialog: null }),
}));
