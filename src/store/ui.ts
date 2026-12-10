import { create } from "zustand";

export type Tool = "select" | "add";

/** Preferensi tampilan kanvas yang diingat antar sesi (bukan bagian file .e2f). */
export interface ViewPrefs {
  /** Garis grid ditampilkan tiap N step (1, 2, 4, 8). */
  gridStep: number;
  /** Pengali keterlihatan garis grid (0.5-3). */
  gridStrength: number;
  /** Tebal garis grid dalam px layar (1-3). */
  gridWidth: number;
  /** Performer ditempel ke kelipatan N step saat digeser/ditambah; 0 = bebas. */
  snapStep: number;
  rulers: boolean;
}
export const DEFAULT_VIEW_PREFS: ViewPrefs = { gridStep: 1, gridStrength: 1, gridWidth: 1, snapStep: 1, rulers: true };
const PREFS_KEY = "eight2five.view.v1";

export function loadViewPrefs(raw: string | null): ViewPrefs {
  const d = DEFAULT_VIEW_PREFS;
  try {
    const o = raw ? (JSON.parse(raw) as Partial<ViewPrefs>) : {};
    const num = (v: unknown, lo: number, hi: number, fb: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fb);
    return {
      gridStep: [1, 2, 4, 8].includes(o.gridStep as number) ? (o.gridStep as number) : d.gridStep,
      gridStrength: num(o.gridStrength, 0.5, 3, d.gridStrength),
      gridWidth: num(o.gridWidth, 1, 3, d.gridWidth),
      snapStep: [0, 0.5, 1, 2, 4, 8].includes(o.snapStep as number) ? (o.snapStep as number) : d.snapStep,
      rulers: typeof o.rulers === "boolean" ? o.rulers : d.rulers,
    };
  } catch {
    return { ...d };
  }
}
const readPrefs = (): ViewPrefs => {
  try {
    return loadViewPrefs(typeof localStorage === "undefined" ? null : localStorage.getItem(PREFS_KEY));
  } catch {
    return { ...DEFAULT_VIEW_PREFS };
  }
};
const savePrefs = (p: ViewPrefs) => {
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem(PREFS_KEY, JSON.stringify(p));
  } catch {
    /* penyimpanan penuh/diblokir: abaikan */
  }
};

interface UiState {
  tool: Tool;
  setTool(t: Tool): void;
  /** Grid 8-to-5 sebagai alat bantu tampilan (tidak disimpan di .e2f). Default on. */
  /** Properti yang dipilih (panel Properti). */
  selectedPropId: string | null;
  selectProp(id: string | null): void;
  grid: boolean;
  toggleGrid(): void;
  prefs: ViewPrefs;
  setPrefs(p: Partial<ViewPrefs>): void;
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
  prefs: readPrefs(),
  setPrefs: (p) =>
    set((s) => {
      const prefs = loadViewPrefs(JSON.stringify({ ...s.prefs, ...p }));
      savePrefs(prefs);
      return { prefs };
    }),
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
