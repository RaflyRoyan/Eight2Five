import { create } from "zustand";
import type { ValidationIssue } from "../../core/contracts";

/** Slot milik Paket D. Pengaturan batas ada di Show.validation. */
interface ValidationState {
  issues: ValidationIssue[];
  computing: boolean;
  highlighted: string | null;
  set(patch: Partial<Omit<ValidationState, "set">>): void;
}

export const useValidation = create<ValidationState>((set) => ({
  issues: [],
  computing: false,
  highlighted: null,
  set: (patch) => set(patch),
}));
