export type VideoErrorCode =
  | "empty-show"
  | "webcodecs-unsupported"
  | "codec-unsupported"
  | "audio-codec-unsupported"
  | "audio-missing"
  | "audio-forbidden"
  | "audio-decode"
  | "too-large"
  | "encoder-failed"
  | "write-disk-full"
  | "write-forbidden"
  | "write-busy"
  | "write-failed"
  | "cancelled";

/** Kode error yang bisa dipulihkan dengan mengekspor tanpa audio. */
export const AUDIO_ERROR_CODES: ReadonlySet<VideoErrorCode> = new Set<VideoErrorCode>([
  "audio-codec-unsupported",
  "audio-missing",
  "audio-forbidden",
  "audio-decode",
]);

export class VideoExportError extends Error {
  constructor(
    readonly code: VideoErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "VideoExportError";
  }
  /** Pengguna dapat mencoba lagi tanpa audio. */
  get canRetryWithoutAudio(): boolean {
    return AUDIO_ERROR_CODES.has(this.code);
  }
}

const raw = (e: unknown): string => (e instanceof Error ? e.message : String(e));

/** Petakan error tulis berkas (plugin-fs / browser) ke kode + pesan yang jelas. */
export function classifyWriteError(e: unknown, path: string): VideoExportError {
  if (e instanceof VideoExportError) return e;
  const r = raw(e);
  if (/os error 112|no space|not enough space|disk full|quota/i.test(r))
    return new VideoExportError("write-disk-full", `Disk penuh, video tidak tersimpan: ${path}. Kosongkan ruang lalu coba lagi. (${r})`);
  if (/os error 32\b|being used by another process|sharing violation|busy/i.test(r))
    return new VideoExportError("write-busy", `Berkas sedang dipakai program lain (mis. pemutar video): ${path}. Tutup lalu coba lagi. (${r})`);
  if (/forbidden path|not allowed|permission|scope|access is denied|os error 5\b|read-only/i.test(r))
    return new VideoExportError("write-forbidden", `Tidak ada izin menulis ke ${path}. Pilih folder lain. (${r})`);
  return new VideoExportError("write-failed", `Gagal menulis video ke ${path}: ${r}`);
}

/** Petakan error baca/decode audio. `kind` dari AudioFileError (platform) bila ada. */
export function classifyAudioError(e: unknown, path: string | null): VideoExportError {
  if (e instanceof VideoExportError) return e;
  const kind = (e as { kind?: string } | null)?.kind;
  const where = path ?? "(tanpa path)";
  if (kind === "not-found") return new VideoExportError("audio-missing", `File audio tidak ditemukan: ${where}. Relink audio di tab Waveform, atau ekspor tanpa audio.`);
  if (kind === "forbidden") return new VideoExportError("audio-forbidden", `Izin baca file audio ditolak: ${where}. Pilih ulang audio di tab Waveform, atau ekspor tanpa audio.`);
  if (kind === "other") return new VideoExportError("audio-decode", `${raw(e)} Anda dapat mengekspor tanpa audio.`);
  return new VideoExportError("audio-decode", `Audio gagal didecode (${raw(e)}). Anda dapat mengekspor tanpa audio.`);
}

/** Error tak dikenal dari encoder/muxer/render. */
export function classifyUnknown(e: unknown): VideoExportError {
  if (e instanceof VideoExportError) return e;
  return new VideoExportError("encoder-failed", `Export video gagal: ${raw(e)}`);
}

export const MSG = {
  noWebCodecs: "WebView2 di komputer ini tidak menyediakan WebCodecs (VideoEncoder), jadi export video tidak tersedia. Perbarui Microsoft Edge WebView2 Runtime lalu coba lagi.",
  noCodec: (res: string) =>
    `Encoder H.264 untuk ${res} tidak didukung di komputer ini (dukungan H.264 bergantung OS/driver). Coba resolusi lain atau perbarui Windows/WebView2.`,
  noAudioCodec: "Encoder audio AAC tidak didukung di komputer ini. Anda dapat mengekspor tanpa audio.",
  emptyShow: "Show kosong: tambahkan minimal satu set (dan performer) sebelum export video.",
  noPerformers: "Show tidak punya performer: tidak ada yang bisa digambar.",
  zeroDuration: "Durasi show 0 count: beri durasi pada set terakhir sebelum export video.",
  cancelled: "Export video dibatalkan.",
};
