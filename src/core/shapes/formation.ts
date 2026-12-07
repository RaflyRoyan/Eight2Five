import type { Point, Positions } from "../model";
import { centroid, clonePositions, presentIds } from "./geometry";

export const FORMATION_VERSION = 1;

/** Formasi tersimpan: offset (yard) tiap titik terhadap centroid, berurutan menurut urutan seleksi saat disimpan. */
export interface Formation {
  version: number;
  id: string;
  name: string;
  /** ISO 8601. */
  createdAt: string;
  offsets: Point[];
}

/** Buat formasi dari seleksi. Mengembalikan null jika tidak ada performer valid. */
export function createFormation(positions: Positions, ids: string[], meta: { id: string; name: string; createdAt: string }): Formation | null {
  const list = presentIds(positions, ids);
  if (list.length === 0) return null;
  const pts = list.map((i) => positions[i]);
  const c = centroid(pts);
  return {
    version: FORMATION_VERSION,
    id: meta.id,
    name: meta.name.trim(),
    createdAt: meta.createdAt,
    offsets: pts.map((p) => ({ x: p.x - c.x, y: p.y - c.y })),
  };
}

export interface PlaceResult {
  positions: Positions;
  /** Jumlah performer yang diletakkan = min(jumlah id, jumlah titik formasi). */
  placed: number;
  /** Jumlah titik formasi dan jumlah performer tidak sama. */
  mismatch: boolean;
}

/**
 * Tempatkan formasi dengan centroid di `at`. Performer ke-i (urutan `ids`) mengambil offset ke-i.
 * Jika jumlah berbeda: hanya min(n, m) yang diletakkan, sisanya tidak berubah (mismatch=true).
 */
export function placeFormation(positions: Positions, ids: string[], formation: Formation, at: Point): PlaceResult {
  const out = clonePositions(positions);
  const list = presentIds(positions, ids);
  const placed = Math.min(list.length, formation.offsets.length);
  for (let i = 0; i < placed; i++) out[list[i]] = { x: at.x + formation.offsets[i].x, y: at.y + formation.offsets[i].y };
  return { positions: out, placed, mismatch: list.length !== formation.offsets.length };
}

export type ParseResult = { ok: true; formation: Formation } | { ok: false; error: string };

export const serializeFormation = (f: Formation): string => JSON.stringify(f, null, 2);

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** Validasi + parse. Tidak pernah melempar; pesan error dalam bahasa Indonesia. */
export function parseFormation(text: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: "Berkas formasi rusak: bukan JSON yang valid." };
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return { ok: false, error: "Berkas formasi rusak: isi harus berupa objek." };
  const o = raw as Record<string, unknown>;
  if (!isNum(o.version) || !Number.isInteger(o.version) || o.version < 1) return { ok: false, error: "Berkas formasi tidak punya versi yang valid." };
  if (o.version > FORMATION_VERSION) {
    return { ok: false, error: `Formasi dibuat dengan versi ${o.version}, aplikasi ini hanya mendukung sampai versi ${FORMATION_VERSION}. Perbarui aplikasi.` };
  }
  if (typeof o.id !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(o.id)) return { ok: false, error: "Id formasi tidak valid (hanya huruf, angka, - dan _)." };
  if (typeof o.name !== "string" || o.name.trim() === "") return { ok: false, error: "Nama formasi kosong atau bukan teks." };
  if (!Array.isArray(o.offsets) || o.offsets.length === 0) return { ok: false, error: "Formasi tidak berisi titik." };
  const offsets: Point[] = [];
  for (let i = 0; i < o.offsets.length; i++) {
    const p = o.offsets[i] as { x?: unknown; y?: unknown } | null;
    if (!p || typeof p !== "object" || !isNum(p.x) || !isNum(p.y)) return { ok: false, error: `Titik ke-${i + 1} tidak valid (x dan y harus angka).` };
    offsets.push({ x: p.x, y: p.y });
  }
  const createdAt = typeof o.createdAt === "string" ? o.createdAt : "";
  return { ok: true, formation: { version: FORMATION_VERSION, id: o.id, name: o.name.trim(), createdAt, offsets } };
}

export function renameFormation(f: Formation, name: string): Formation {
  return { ...f, name: name.trim() || f.name };
}
