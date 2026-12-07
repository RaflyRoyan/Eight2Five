/**
 * Pembungkus Tauri untuk export berkas biner (PDF). UI tidak memanggil Tauri langsung.
 * Butuh izin `dialog:allow-save` (sudah ada) dan `fs:allow-write-file` (BELUM; catat di integrasi).
 * Di luar Tauri (dev di browser): fallback unduh via Blob + anchor.
 */
import { save } from "@tauri-apps/plugin-dialog";
import { writeFile } from "@tauri-apps/plugin-fs";
import { isTauri } from "./files";

/** Buang karakter terlarang pada nama berkas Windows. */
export function safeFileName(name: string, fallback = "export"): string {
  const cleaned = name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_").replace(/[. ]+$/g, "").trim();
  return cleaned || fallback;
}

/** Dialog simpan native. Mengembalikan path, atau null jika dibatalkan. Di luar Tauri: kembalikan nama berkas (tanpa dialog). */
export async function pickPdfSavePath(defaultFileName: string): Promise<string | null> {
  const name = safeFileName(defaultFileName.replace(/\.pdf$/i, "")) + ".pdf";
  if (!isTauri()) return name;
  const target = await save({ filters: [{ name: "PDF", extensions: ["pdf"] }], defaultPath: name });
  if (!target) return null;
  return target.toLowerCase().endsWith(".pdf") ? target : target + ".pdf";
}

/** Tulis biner ke path hasil pickPdfSavePath. Di luar Tauri: picu unduhan browser. */
export async function writeBinaryFile(path: string, bytes: Uint8Array): Promise<void> {
  if (!isTauri()) {
    const blob = new Blob([bytes as BlobPart], { type: "application/pdf" });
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
