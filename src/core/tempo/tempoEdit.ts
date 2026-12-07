import type { TempoChange, TimeSignature } from "../model";

/** Batas BPM yang diterima editor. */
export const MIN_BPM = 20;
export const MAX_BPM = 300;

export const isValidBpm = (v: number): boolean => Number.isFinite(v) && v >= MIN_BPM && v <= MAX_BPM;

/** Urut menurut count; count harus bulat > 0 (count 0 = Show.tempo, D9); count kembar: yang belakangan menang. */
export function normalizeTempoMap(map: readonly TempoChange[]): TempoChange[] {
  const byCount = new Map<number, TempoChange>();
  for (const c of map) {
    if (Number.isInteger(c.count) && c.count > 0 && isValidBpm(c.bpm)) byCount.set(c.count, c);
  }
  return [...byCount.values()].sort((a, b) => a.count - b.count);
}

/** Tambah perubahan; kalau count sudah ada, menggantikan. Count tidak valid → peta tidak berubah. */
export function addTempoChange(map: readonly TempoChange[], change: TempoChange): TempoChange[] {
  if (!Number.isInteger(change.count) || change.count <= 0 || !isValidBpm(change.bpm)) return [...map];
  return normalizeTempoMap([...map.filter((c) => c.count !== change.count), change]);
}

/**
 * Ubah entri ke-`index`. Mengembalikan null bila hasilnya tidak valid
 * (count bukan bulat > 0, BPM di luar batas, atau count bentrok dengan entri lain).
 */
export function updateTempoChange(
  map: readonly TempoChange[],
  index: number,
  patch: Partial<Omit<TempoChange, "timeSignature">> & { timeSignature?: TimeSignature | null },
): TempoChange[] | null {
  const cur = map[index];
  if (!cur) return null;
  const next: TempoChange = { count: patch.count ?? cur.count, bpm: patch.bpm ?? cur.bpm };
  const ts = patch.timeSignature === undefined ? cur.timeSignature : patch.timeSignature ?? undefined;
  if (ts) next.timeSignature = ts;
  if (!Number.isInteger(next.count) || next.count <= 0 || !isValidBpm(next.bpm)) return null;
  if (map.some((c, i) => i !== index && c.count === next.count)) return null;
  return normalizeTempoMap(map.map((c, i) => (i === index ? next : c)));
}

export function removeTempoChange(map: readonly TempoChange[], index: number): TempoChange[] {
  return map.filter((_, i) => i !== index);
}

/** Count bebas pertama (internal, > 0) mulai dari `from`. */
export function firstFreeCount(map: readonly TempoChange[], from: number): number {
  let c = Math.max(1, Math.floor(from));
  while (map.some((m) => m.count === c)) c++;
  return c;
}
