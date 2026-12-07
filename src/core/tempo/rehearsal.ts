import type { RehearsalMark, Show } from "../model";

/** Mark urut menurut count (stabil; tidak memutasi masukan). */
export function sortedMarks(show: Pick<Show, "rehearsalMarks">): RehearsalMark[] {
  return [...(show.rehearsalMarks ?? [])].sort((a, b) => a.count - b.count);
}

/** Mark terakhir dengan count <= `count` (mark yang sedang berlaku); null jika belum ada. */
export function markAtCount(show: Pick<Show, "rehearsalMarks">, count: number): RehearsalMark | null {
  let found: RehearsalMark | null = null;
  for (const m of sortedMarks(show)) {
    if (m.count <= count) found = m;
    else break;
  }
  return found;
}

/** Mark pertama dengan count > `count`; null jika tidak ada. */
export function nextMark(show: Pick<Show, "rehearsalMarks">, count: number): RehearsalMark | null {
  return sortedMarks(show).find((m) => m.count > count) ?? null;
}

/** Mark terakhir dengan count < `count` (untuk tombol "mark sebelumnya"); null jika tidak ada. */
export function previousMark(show: Pick<Show, "rehearsalMarks">, count: number): RehearsalMark | null {
  let found: RehearsalMark | null = null;
  for (const m of sortedMarks(show)) {
    if (m.count < count) found = m;
    else break;
  }
  return found;
}

/** Cari menurut nama (tanpa beda huruf besar/kecil, spasi tepi diabaikan); mark pertama yang cocok. */
export function findMarkByName(show: Pick<Show, "rehearsalMarks">, name: string): RehearsalMark | null {
  const q = name.trim().toLowerCase();
  return sortedMarks(show).find((m) => m.name.trim().toLowerCase() === q) ?? null;
}
