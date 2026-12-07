/** Format yang ditawarkan di dialog. WebView2 (Chromium) mendukung mp3/wav; m4a/AAC umumnya didukung di Windows. */
export const AUDIO_EXTENSIONS = ["mp3", "wav", "m4a"] as const;

const MIME: Record<string, string> = { mp3: "audio/mpeg", wav: "audio/wav", m4a: "audio/mp4", aac: "audio/aac", ogg: "audio/ogg", flac: "audio/flac" };

export function extensionOf(fileName: string): string {
  const i = fileName.lastIndexOf(".");
  return i < 0 ? "" : fileName.slice(i + 1).toLowerCase();
}

export const isSupportedAudioName = (fileName: string): boolean => (AUDIO_EXTENSIONS as readonly string[]).includes(extensionOf(fileName));

/** MIME untuk Blob; ekstensi tak dikenal → "audio/mpeg" (browser tetap mengendus isi). */
export const mimeForFileName = (fileName: string): string => MIME[extensionOf(fileName)] ?? "audio/mpeg";
