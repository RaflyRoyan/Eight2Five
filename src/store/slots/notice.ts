import { create } from "zustand";

export interface Notice {
  id: number;
  kind: "info" | "error";
  text: string;
}

let nextId = 1;
const TIMEOUT_MS = 8000;

/** Pesan singkat (toast) untuk hasil aksi yang tidak punya tempat lain (impor/ekspor, salin/tempel). */
export const useNotices = create<{ items: Notice[]; push(kind: Notice["kind"], text: string): void; dismiss(id: number): void }>((set, get) => ({
  items: [],
  push: (kind, text) => {
    const id = nextId++;
    set((s) => ({ items: [...s.items.slice(-3), { id, kind, text }] }));
    setTimeout(() => get().dismiss(id), TIMEOUT_MS);
  },
  dismiss: (id) => set((s) => ({ items: s.items.filter((n) => n.id !== id) })),
}));

export const notify = (text: string): void => useNotices.getState().push("info", text);
export const notifyError = (text: string): void => useNotices.getState().push("error", text);
