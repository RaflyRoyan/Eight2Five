/**
 * Pembungkus Tauri untuk audio (Paket B). UI/store tidak memanggil Tauri langsung.
 * Izin yang dibutuhkan: `dialog:allow-open` (sudah ada) dan `fs:allow-read-file` (BELUM; catat di integrasi).
 * Path hasil dialog otomatis masuk scope fs untuk sesi berjalan; agar terbaca lagi di sesi berikutnya (D7)
 * integrator perlu plugin persisted-scope.
 */
import { open } from "@tauri-apps/plugin-dialog";
import { readFile } from "@tauri-apps/plugin-fs";
import { AUDIO_EXTENSIONS } from "../core/audio";

export type AudioFileErrorKind = "not-found" | "forbidden" | "other";

export class AudioFileError extends Error {
  constructor(
    readonly kind: AudioFileErrorKind,
    message: string,
  ) {
    super(message);
    this.name = "AudioFileError";
  }
}

/** Petakan error plugin-fs (string/Error) ke jenis error + pesan yang jelas untuk pengguna. */
export function classifyFsError(e: unknown, path: string): AudioFileError {
  const raw = e instanceof Error ? e.message : String(e);
  if (/forbidden path|not allowed|permission|scope|access is denied|os error 5\b/i.test(raw)) {
    return new AudioFileError("forbidden", `Izin baca file audio ditolak: ${path}. Pilih ulang file lewat dialog agar izin diberikan. (${raw})`);
  }
  if (/os error (2|3)\b|not found|no such file|cannot find|does not exist/i.test(raw)) {
    return new AudioFileError("not-found", `File audio tidak ditemukan: ${path}`);
  }
  return new AudioFileError("other", `Gagal membaca file audio ${path}: ${raw}`);
}

export interface AudioFilesApi {
  readBytes(path: string): Promise<Uint8Array>;
}

export const audioFiles: AudioFilesApi = {
  async readBytes(path) {
    try {
      return await readFile(path);
    } catch (e) {
      throw classifyFsError(e, path);
    }
  },
};

/** Dialog native pilih audio (mp3/wav/m4a). null bila dibatalkan. */
export async function pickAudioFile(): Promise<string | null> {
  const path = await open({
    multiple: false,
    directory: false,
    filters: [{ name: "Audio", extensions: [...AUDIO_EXTENSIONS] }],
  });
  return typeof path === "string" ? path : null;
}
