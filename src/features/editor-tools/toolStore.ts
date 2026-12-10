import { create } from "zustand";
import {
  DEFAULT_SNAP,
  DEFAULT_TOOL_SETTINGS,
  type Formation,
  type ShapeToolId,
  type ShapeToolSettings,
} from "../../core/shapes";
import type { HashStandard } from "../../core/model";

/** "place" = klik kanvas untuk menempatkan `pendingFormation` (milik library formasi). */
/** "sketch" = gambar garis bantu (bukan menggerakkan performer). */
/** "measure" = alat ukur jarak/sudut (tidak mengubah posisi). */
export type ActiveTool = ShapeToolId | "place" | "sketch" | "measure" | null;

interface ToolState {
  active: ActiveTool;
  settings: ShapeToolSettings;
  snap: { stepGrid: boolean; yardLines: boolean; hash: boolean };
  rotateDegrees: number;
  scaleFactor: number;
  pendingFormation: Formation | null;
  /** Pesan singkat untuk pengguna (mis. seleksi kosong). */
  notice: string | null;

  setActive(t: ActiveTool): void;
  toggleTool(t: ShapeToolId): void;
  patchSettings(p: Partial<ShapeToolSettings>): void;
  toggleSnap(k: "stepGrid" | "yardLines" | "hash"): void;
  setRotate(d: number): void;
  setScale(f: number): void;
  armPlacement(f: Formation): void;
  setNotice(m: string | null): void;
}

export const useToolStore = create<ToolState>((set) => ({
  active: null,
  settings: { ...DEFAULT_TOOL_SETTINGS },
  snap: { stepGrid: DEFAULT_SNAP.stepGrid, yardLines: DEFAULT_SNAP.yardLines, hash: DEFAULT_SNAP.hash },
  rotateDegrees: 90,
  scaleFactor: 1.25,
  pendingFormation: null,
  notice: null,

  setActive: (active) => set({ active, notice: null, ...(active === "place" ? {} : { pendingFormation: null }) }),
  toggleTool: (t) => set((s) => ({ active: s.active === t ? null : t, pendingFormation: null, notice: null })),
  patchSettings: (p) => set((s) => ({ settings: { ...s.settings, ...p } })),
  toggleSnap: (k) => set((s) => ({ snap: { ...s.snap, [k]: !s.snap[k] } })),
  setRotate: (rotateDegrees) => set({ rotateDegrees }),
  setScale: (scaleFactor) => set({ scaleFactor }),
  armPlacement: (f) => set({ active: "place", pendingFormation: f, notice: null }),
  setNotice: (notice) => set({ notice }),
}));

export const snapOptions = (snap: ToolState["snap"], hashStandard: HashStandard) => ({ ...snap, hashStandard });
