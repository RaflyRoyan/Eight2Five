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

/** Menu di bar atas. */
export type MenuId = "file" | "edit" | "view";
export const MENU_LABELS: Record<MenuId, string> = { file: "Berkas", edit: "Edit", view: "Tampilan" };
/** Satu baris di dropdown menu bar atas. */
export interface MenuItem extends Base {
  menu: MenuId;
  label: string;
  /** Teks pintasan, hanya tampilan (mis. "Ctrl+S"). */
  shortcut?: string;
  /** Garis pemisah di atas baris ini. */
  separatorBefore?: boolean;
  /** Hook reaktif untuk label dinamis (mis. "Sembunyikan grid"); menggantikan `label`. */
  useLabel?: () => string;
  /** Hook reaktif; true = baris nonaktif. */
  useDisabled?: () => boolean;
  run(): void;
}
/** Kontrol di rail alat kiri (setelah Pilih / + Performer). */
export interface ToolRailItem extends Base {
  component: ComponentType;
}
/** Kontrol di bar transport (di atas panel bawah). */
export interface TransportItem extends Base {
  component: ComponentType;
}
/** Tab di panel bawah (di samping "Set"). */
export interface BottomTab extends Base {
  label: string;
  component: ComponentType;
}
/** Panel di kolom kanan, di bawah Properti. */
export interface SidePanel extends Base {
  /** Judul di kepala akordeon panel kanan. */
  title: string;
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
  menuItems: MenuItem[];
  toolRailItems: ToolRailItem[];
  transportItems: TransportItem[];
  bottomTabs: BottomTab[];
  sidePanels: SidePanel[];
  canvasLayers: CanvasLayer[];
  canvasOverlays: CanvasOverlay[];
}

export const useRegistry = create<RegistryState>(() => ({
  menuItems: [],
  toolRailItems: [],
  transportItems: [],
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

export const registerMenuItem = (i: MenuItem) => add("menuItems", i);
export const registerToolRailItem = (i: ToolRailItem) => add("toolRailItems", i);
export const registerTransportItem = (i: TransportItem) => add("transportItems", i);
export const registerBottomTab = (i: BottomTab) => add("bottomTabs", i);
export const registerSidePanel = (i: SidePanel) => add("sidePanels", i);
export const registerCanvasLayer = (i: CanvasLayer) => add("canvasLayers", i);
export const registerCanvasOverlay = (i: CanvasOverlay) => add("canvasOverlays", i);
