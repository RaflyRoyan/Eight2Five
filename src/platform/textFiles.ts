/**
 * Berkas teks umum (CSV, HTML, JSON) lewat dialog native. UI tidak memanggil Tauri langsung.
 * Izin: dialog open/save + fs baca/tulis teks (sudah ada); path dari dialog otomatis masuk scope.
 * Di luar Tauri (dev di browser): unduh via Blob dan pilih berkas via <input type=file>.
 */
import { open, save } from "@tauri-apps/plugin-dialog";
import { readTextFile, writeTextFile } from "@tauri-apps/plugin-fs";
import { isTauri } from "./files";
import { safeFileName } from "./exportFiles";

export interface TextFileKind {
  /** Nama filter di dialog, mis. "CSV". */
  label: string;
  /** Ekstensi tanpa titik, mis. "csv". */
  ext: string;
  mime: string;
}

export const CSV: TextFileKind = { label: "CSV", ext: "csv", mime: "text/csv" };
export const HTML: TextFileKind = { label: "HTML", ext: "html", mime: "text/html" };

/** Dialog simpan. Mengembalikan path (null = batal). Di luar Tauri: nama berkas saja. */
export async function pickTextSavePath(defaultName: string, kind: TextFileKind): Promise<string | null> {
  const stem = safeFileName(defaultName.replace(new RegExp(`\.${kind.ext}$`, "i"), ""));
  const name = `${stem}.${kind.ext}`;
  if (!isTauri()) return name;
  const target = await save({ filters: [{ name: kind.label, extensions: [kind.ext] }], defaultPath: name });
  if (!target) return null;
  return target.toLowerCase().endsWith(`.${kind.ext}`) ? target : `${target}.${kind.ext}`;
}

export async function writeTextTo(path: string, text: string, kind: TextFileKind): Promise<void> {
  if (!isTauri()) {
    const url = URL.createObjectURL(new Blob([text], { type: `${kind.mime};charset=utf-8` }));
    const a = document.createElement("a");
    a.href = url;
    a.download = path;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return;
  }
  await writeTextFile(path, text);
}

/** Dialog buka berkas teks. Null = batal. */
export async function openTextFile(kinds: TextFileKind[]): Promise<{ name: string; text: string } | null> {
  if (!isTauri()) {
    return new Promise((resolve) => {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = kinds.map((k) => `.${k.ext}`).join(",");
      input.onchange = async () => {
        const f = input.files?.[0];
        resolve(f ? { name: f.name, text: await f.text() } : null);
      };
      input.oncancel = () => resolve(null);
      input.click();
    });
  }
  const path = await open({ multiple: false, directory: false, filters: kinds.map((k) => ({ name: k.label, extensions: [k.ext] })) });
  if (typeof path !== "string") return null;
  return { name: path.split(/[\/]/).pop() ?? path, text: await readTextFile(path) };
}
