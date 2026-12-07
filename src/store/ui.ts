import { create } from "zustand";

export type Tool = "select" | "add";

interface UiState {
  tool: Tool;
  setTool(t: Tool): void;
  /** Naikkan nilai ini untuk meminta kanvas fit-to-view. */
  fitRequest: number;
  requestFit(): void;
  zoomRequest: { factor: number; n: number } | null;
  requestZoom(factor: number): void;
}

export const useUi = create<UiState>((set) => ({
  tool: "select",
  setTool: (tool) => set({ tool }),
  fitRequest: 0,
  requestFit: () => set((s) => ({ fitRequest: s.fitRequest + 1 })),
  zoomRequest: null,
  requestZoom: (factor) => set((s) => ({ zoomRequest: { factor, n: (s.zoomRequest?.n ?? 0) + 1 } })),
}));
