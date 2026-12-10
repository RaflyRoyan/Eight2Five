import { create } from "zustand";

/** Cermin posisi/zoom kanvas (diisi FieldCanvas) agar penggaris dan overlay lain bisa menggambar sejajar. */
interface ViewportState {
  scale: number;
  x: number;
  y: number;
  w: number;
  h: number;
  set(v: { scale: number; x: number; y: number; w: number; h: number }): void;
}
export const useViewport = create<ViewportState>((set) => ({ scale: 1, x: 0, y: 0, w: 800, h: 500, set: (v) => set(v) }));
