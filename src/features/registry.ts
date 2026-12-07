/**
 * Titik sambung UI antar paket. Tiap paket mendaftarkan komponennya dari src/features/<paket>/index.ts
 * dan TIDAK mengedit App/Toolbar/FieldCanvas. src/features/index.ts hanya mengimpor tiap paket (satu baris per paket).
 */
import type { ComponentType } from "react";
import { create } from "zustand";

interface Base {
  id: string;
  /** Urutan tampil, kecil dulu. */
  order: number;
}

/** Tombol/kontrol di toolbar atas (setelah tombol bawaan). */
export interface ToolbarItem extends Base {
  component: ComponentType;
}
/** Tab di panel bawah (di samping "Set"). */
export interface BottomTab extends Base {
  label: string;
  component: ComponentType;
}
/** Panel di kolom kanan, di bawah Properti. */
export interface SidePanel extends Base {
  component: ComponentType;
}
/** Layer di dalam Stage Konva, di atas performer. Dirender di dalam <Stage>, jadi harus mengembalikan elemen react-konva (mis. <Layer>). */
export interface CanvasLayer extends Base {
  component: ComponentType;
}
/** Overlay DOM di atas kanvas (HUD, tombol mengambang). */
export interface CanvasOverlay extends Base {
  component: ComponentType;
}

interface RegistryState {
  toolbarItems: ToolbarItem[];
  bottomTabs: BottomTab[];
  sidePanels: SidePanel[];
  canvasLayers: CanvasLayer[];
  canvasOverlays: CanvasOverlay[];
}

export const useRegistry = create<RegistryState>(() => ({
  toolbarItems: [],
  bottomTabs: [],
  sidePanels: [],
  canvasLayers: [],
  canvasOverlays: [],
}));

type Key = keyof RegistryState;

function add<K extends Key>(key: K, item: RegistryState[K][number]) {
  useRegistry.setState((s) => {
    const list = (s[key] as Base[]).filter((x) => x.id !== item.id); // id sama = ganti (aman untuk HMR)
    return { [key]: [...list, item].sort((a, b) => a.order - b.order) } as Pick<RegistryState, K>;
  });
}

export const registerToolbarItem = (i: ToolbarItem) => add("toolbarItems", i);
export const registerBottomTab = (i: BottomTab) => add("bottomTabs", i);
export const registerSidePanel = (i: SidePanel) => add("sidePanels", i);
export const registerCanvasLayer = (i: CanvasLayer) => add("canvasLayers", i);
export const registerCanvasOverlay = (i: CanvasOverlay) => add("canvasOverlays", i);
