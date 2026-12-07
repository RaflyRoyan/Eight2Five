/**
 * Penyimpanan library formasi. Pembungkus API Tauri (plugin-fs, BaseDirectory.AppData/formations);
 * di luar Tauri (test / browser dev) jatuh ke localStorage. UI memakai `formationLibrary`.
 * Format dan validasi formasi ada di core/shapes/formation.ts (murni).
 */
import { BaseDirectory, mkdir, readDir, readTextFile, remove, writeTextFile } from "@tauri-apps/plugin-fs";
import {
  createFormation,
  parseFormation,
  renameFormation,
  serializeFormation,
  type Formation,
} from "../core/shapes/formation";
import type { Positions } from "../core/model";
import { isTauri } from "./files";

export const FORMATIONS_DIR = "formations";
export const LOCAL_STORAGE_KEY = "drill-designer.formations.v1";

/** Backend mentah: id berkas → teks. Dapat diganti saat test. */
export interface FormationBackend {
  list(): Promise<{ id: string; text: string }[]>;
  write(id: string, text: string): Promise<void>;
  remove(id: string): Promise<void>;
}

export interface LibraryListing {
  formations: Formation[];
  /** Berkas yang rusak/tidak valid: dilewati, tidak membuat crash. */
  errors: { id: string; error: string }[];
}

const SAFE_ID = /^[A-Za-z0-9_-]{1,80}$/;

export function newFormationId(): string {
  return `f-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createFormationLibrary(backend: FormationBackend) {
  return {
    async list(): Promise<LibraryListing> {
      const formations: Formation[] = [];
      const errors: { id: string; error: string }[] = [];
      let raw: { id: string; text: string }[];
      try {
        raw = await backend.list();
      } catch (e) {
        return { formations, errors: [{ id: "*", error: `Gagal membaca library formasi: ${String(e)}` }] };
      }
      for (const { id, text } of raw) {
        const r = parseFormation(text);
        if (!r.ok) errors.push({ id, error: r.error });
        else if (r.formation.id !== id) errors.push({ id, error: "Id di dalam berkas tidak sama dengan nama berkas." });
        else formations.push(r.formation);
      }
      formations.sort((a, b) => a.name.localeCompare(b.name, "id") || a.createdAt.localeCompare(b.createdAt));
      return { formations, errors };
    },

    /** Simpan seleksi sebagai formasi baru. Null jika seleksi kosong. */
    async saveSelection(name: string, positions: Positions, ids: string[]): Promise<Formation | null> {
      const f = createFormation(positions, ids, { id: newFormationId(), name: name.trim() || "Formasi", createdAt: new Date().toISOString() });
      if (!f) return null;
      await backend.write(f.id, serializeFormation(f));
      return f;
    },

    async rename(f: Formation, name: string): Promise<Formation> {
      const next = renameFormation(f, name);
      await backend.write(next.id, serializeFormation(next));
      return next;
    },

    async delete(id: string): Promise<void> {
      if (!SAFE_ID.test(id)) throw new Error("Id formasi tidak valid.");
      await backend.remove(id);
    },
  };
}

// ---------- backend localStorage ----------

function readMap(): Record<string, string> {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(LOCAL_STORAGE_KEY) ?? "{}");
    if (v && typeof v === "object" && !Array.isArray(v)) {
      return Object.fromEntries(Object.entries(v).filter(([, t]) => typeof t === "string")) as Record<string, string>;
    }
  } catch {
    /* data rusak: anggap kosong */
  }
  return {};
}

export const localStorageBackend: FormationBackend = {
  async list() {
    return Object.entries(readMap()).map(([id, text]) => ({ id, text }));
  },
  async write(id, text) {
    if (!SAFE_ID.test(id)) throw new Error("Id formasi tidak valid.");
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify({ ...readMap(), [id]: text }));
  },
  async remove(id) {
    const m = readMap();
    delete m[id];
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(m));
  },
};

// ---------- backend Tauri (AppData/formations/<id>.json) ----------

const fileOf = (id: string) => `${FORMATIONS_DIR}/${id}.json`;
const opts = { baseDir: BaseDirectory.AppData } as const;

export const tauriBackend: FormationBackend = {
  async list() {
    await mkdir(FORMATIONS_DIR, { ...opts, recursive: true });
    const entries = await readDir(FORMATIONS_DIR, opts);
    const out: { id: string; text: string }[] = [];
    for (const e of entries) {
      if (!e.isFile || !e.name.endsWith(".json")) continue;
      const id = e.name.slice(0, -".json".length);
      if (!SAFE_ID.test(id)) continue;
      try {
        out.push({ id, text: await readTextFile(fileOf(id), opts) });
      } catch (err) {
        out.push({ id, text: `<<tidak bisa dibaca: ${String(err)}>>` }); // jadi error parse, bukan crash
      }
    }
    return out;
  },
  async write(id, text) {
    if (!SAFE_ID.test(id)) throw new Error("Id formasi tidak valid.");
    await mkdir(FORMATIONS_DIR, { ...opts, recursive: true });
    await writeTextFile(fileOf(id), text, opts);
  },
  async remove(id) {
    if (!SAFE_ID.test(id)) throw new Error("Id formasi tidak valid.");
    await remove(fileOf(id), opts);
  },
};

/** Backend dipilih saat dipakai (bukan saat impor) agar test bisa mengatur lingkungan. */
const lazyBackend: FormationBackend = {
  list: () => (isTauri() ? tauriBackend : localStorageBackend).list(),
  write: (id, t) => (isTauri() ? tauriBackend : localStorageBackend).write(id, t),
  remove: (id) => (isTauri() ? tauriBackend : localStorageBackend).remove(id),
};

export const formationLibrary = createFormationLibrary(lazyBackend);
