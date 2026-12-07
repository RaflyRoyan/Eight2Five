/**
 * Pembungkus Tauri untuk export video MP4: dialog simpan native + tulis biner. UI tidak memanggil Tauri langsung.
 * Butuh `dialog:allow-save` (sudah ada) dan `fs:allow-write-file` (sama dengan export PDF; catat di integrasi).
 * Di luar Tauri (dev di browser): fallback unduhan Blob/anchor.
 */
import { save } from "@tauri-apps/plugin-dialog";
import { writeFile } from "@tauri-apps/plugin-fs";
import { safeFileName } from "./exportFiles";
import { isTauri } from "./files";

/** Dialog simpan MP4. Mengembalikan path, atau null jika dibatalkan. Di luar Tauri: nama berkas (tanpa dialog). */
export async function pickMp4SavePath(defaultFileName: string): Promise<string | null> {
  const name = safeFileName(defaultFileName.replace(/\.mp4$/i, "")) + ".mp4";
  if (!isTauri()) return name;
  const target = await save({ filters: [{ name: "Video MP4", extensions: ["mp4"] }], defaultPath: name });
  if (!target) return null;
  return target.toLowerCase().endsWith(".mp4") ? target : target + ".mp4";
}

/** Tulis biner MP4 ke path hasil pickMp4SavePath. Melempar bila gagal (pemanggil memetakan error). */
export async function writeVideoFile(path: string, bytes: Uint8Array): Promise<void> {
  if (!isTauri()) {
    const blob = new Blob([bytes as BlobPart], { type: "video/mp4" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = path;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return;
  }
  await writeFile(path, bytes);
}
