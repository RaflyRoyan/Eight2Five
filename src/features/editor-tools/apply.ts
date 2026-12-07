import type { Point, Positions } from "../../core/model";
import { positionDeltas } from "../../core/shapes";
import { selectCurrentSet, useEditor } from "../../store/editor";
import { useToolStore } from "./toolStore";

/** Seleksi yang benar-benar ada di set aktif, urutan seleksi dipertahankan. */
export function activeSelection(): { ids: string[]; positions: Positions } {
  const st = useEditor.getState();
  const positions = selectCurrentSet(st).positions;
  return { ids: st.selection.filter((id) => positions[id]), positions };
}

/**
 * Jalankan fungsi murni atas seleksi di set aktif lalu commit lewat moveSelected: SATU entri undo.
 * Mengembalikan true jika ada yang berubah. Seleksi kosong → notice, tanpa perubahan.
 */
export function applyToSelection(fn: (positions: Positions, ids: string[]) => Positions): boolean {
  const { ids, positions } = activeSelection();
  if (ids.length === 0) {
    useToolStore.getState().setNotice("Pilih performer dulu.");
    return false;
  }
  const deltas: Record<string, Point> = positionDeltas(positions, fn(positions, ids), ids);
  if (Object.keys(deltas).length === 0) return false;
  useToolStore.getState().setNotice(null);
  useEditor.getState().moveSelected(deltas);
  return true;
}
