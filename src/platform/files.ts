/**
 * Satu-satunya modul yang menyentuh API Tauri. UI hanya memanggil fungsi di sini.
 * Izin dibatasi di src-tauri/capabilities/default.json (dialog open/save/ask + baca/tulis teks).
 * Path dari dialog otomatis masuk scope fs, jadi tidak ada scope statis.
 */
import { ask, open, save } from "@tauri-apps/plugin-dialog";
import { readTextFile, writeTextFile } from "@tauri-apps/plugin-fs";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { FILE_EXTENSION, LEGACY_FILE_EXTENSIONS, parseShow, serializeShow, type Show } from "../core";

const FILTERS = [{ name: "Eight2Five", extensions: [FILE_EXTENSION] }];
const OPEN_FILTERS = [{ name: "Eight2Five", extensions: [FILE_EXTENSION, ...LEGACY_FILE_EXTENSIONS] }];

export interface OpenedFile {
  path: string;
  show: Show;
}

export async function openDrillFile(): Promise<OpenedFile | null> {
  const path = await open({ multiple: false, directory: false, filters: OPEN_FILTERS });
  if (typeof path !== "string") return null;
  return { path, show: parseShow(await readTextFile(path)) };
}

/** Simpan ke `path`; tanpa path → dialog "Save As". Mengembalikan path akhir, atau null jika dibatalkan. */
export async function saveDrillFile(show: Show, path?: string | null): Promise<string | null> {
  let target = path ?? null;
  if (!target) {
    target = await save({ filters: FILTERS, defaultPath: `${show.name}.${FILE_EXTENSION}` });
    if (!target) return null;
    if (!target.toLowerCase().endsWith(`.${FILE_EXTENSION}`)) target += `.${FILE_EXTENSION}`;
  }
  await writeTextFile(target, serializeShow(show));
  return target;
}

export function confirmDiscardChanges(): Promise<boolean> {
  return ask("Ada perubahan yang belum disimpan. Buang perubahan?", {
    title: "Perubahan belum disimpan",
    kind: "warning",
    okLabel: "Buang",
    cancelLabel: "Batal",
  });
}

/** Aman dipanggil di luar Tauri (mis. browser untuk dev): diam saja jika bukan Tauri. */
export const isTauri = (): boolean => typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

export async function setWindowTitle(title: string): Promise<void> {
  if (!isTauri()) {
    document.title = title;
    return;
  }
  await getCurrentWindow().setTitle(title);
}

/** Cegah penutupan window saat dirty kecuali pengguna setuju. Mengembalikan fungsi untuk melepas listener. */
export async function registerCloseGuard(isDirty: () => boolean): Promise<() => void> {
  if (!isTauri()) return () => {};
  const win = getCurrentWindow();
  return win.onCloseRequested(async (event) => {
    if (!isDirty()) return;
    event.preventDefault();
    if (await confirmDiscardChanges()) await win.destroy();
  });
}
