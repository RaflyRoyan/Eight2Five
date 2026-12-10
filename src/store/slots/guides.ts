import { create } from "zustand";

/** Garis panduan dari penggaris (tidak disimpan di file). axis "x" = garis vertikal di x yard; "y" = garis horizontal di y yard. */
export interface RulerGuide {
  id: string;
  axis: "x" | "y";
  at: number;
}

interface GuidesState {
  guides: RulerGuide[];
  add(g: RulerGuide): void;
  move(id: string, at: number): void;
  remove(id: string): void;
  clear(): void;
}

export const useGuides = create<GuidesState>((set) => ({
  guides: [],
  add: (g) => set((s) => ({ guides: [...s.guides, g] })),
  move: (id, at) => set((s) => ({ guides: s.guides.map((g) => (g.id === id ? { ...g, at } : g)) })),
  remove: (id) => set((s) => ({ guides: s.guides.filter((g) => g.id !== id) })),
  clear: () => set({ guides: [] }),
}));
