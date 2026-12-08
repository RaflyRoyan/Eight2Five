import { create } from "zustand";

export type Tool = "select" | "add";

interface UiState {
  tool: Tool;
  setTool(t: Tool): void;
  /** Grid 8-to-5 sebagai alat bantu tampilan (tidak disimpan di .drill). Default on. */
  /** Properti yang dipilih (panel Properti). */
  selectedPropId: string | null;
  selectProp(id: string | null): void;
  grid: boolean;
  toggleGrid(): void;
  /** Warna zona langkah (N-to-5) pada transisi ke set aktif; alat bantu tampilan (D43). */
  strideZones: boolean;
  toggleStrideZones(): void;
  /** Grup yang disembunyikan/dikunci saat mengedit (tidak disimpan; tidak berlaku di playback/export). Kunci "__none__" = tanpa grup. */
  hiddenGroups: string[];
  lockedGroups: string[];
  toggleGroupHidden(key: string): void;
  toggleGroupLocked(key: string): void;
  clearGroupFlags(): void;
  /** Naikkan nilai ini untuk meminta kanvas fit-to-view. */
  fitRequest: number;
  requestFit(): void;
  zoomRequest: { factor: number; n: number } | null;
  requestZoom(factor: number): void;
}

export const useUi = create<UiState>((set) => ({
  tool: "select",
  setTool: (tool) => set({ tool }),
  selectedPropId: null,
  selectProp: (selectedPropId) => set({ selectedPropId }),
  grid: true,
  toggleGrid: () => set((s) => ({ grid: !s.grid })),
  strideZones: false,
  toggleStrideZones: () => set((s) => ({ strideZones: !s.strideZones })),
  hiddenGroups: [],
  lockedGroups: [],
  toggleGroupHidden: (k) => set((s) => ({ hiddenGroups: s.hiddenGroups.includes(k) ? s.hiddenGroups.filter((x) => x !== k) : [...s.hiddenGroups, k] })),
  toggleGroupLocked: (k) => set((s) => ({ lockedGroups: s.lockedGroups.includes(k) ? s.lockedGroups.filter((x) => x !== k) : [...s.lockedGroups, k] })),
  clearGroupFlags: () => set({ hiddenGroups: [], lockedGroups: [] }),
  fitRequest: 0,
  requestFit: () => set((s) => ({ fitRequest: s.fitRequest + 1 })),
  zoomRequest: null,
  requestZoom: (factor) => set((s) => ({ zoomRequest: { factor, n: (s.zoomRequest?.n ?? 0) + 1 } })),
}));
