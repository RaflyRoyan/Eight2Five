import { create } from "zustand";
import type { ValidationIssue } from "../../core/contracts";

/** Slot milik Paket D. Pengaturan batas ada di Show.validation. */
interface ValidationState {
  issues: ValidationIssue[];
  computing: boolean;
  /** id ValidationIssue yang disorot di kanvas; null = tidak ada. */
  highlighted: string | null;
  /** Ringkasan jalan terakhir (ms, transisi dihitung vs dari cache); null sebelum jalan pertama. */
  lastRun: { ms: number; computed: number; cached: number } | null;
  set(patch: Partial<Omit<ValidationState, "set">>): void;
}

export const useValidation = create<ValidationState>((set) => ({
  issues: [],
  computing: false,
  highlighted: null,
  lastRun: null,
  set: (patch) => set(patch),
}));
