import type { AudioClockElement } from "../../core/audio";
import { mimeForFileName } from "../../core/audio";

/** Elemen audio yang dikendalikan manager (HTMLAudioElement atau palsu di test). */
export interface AudioMedia extends AudioClockElement {
  currentTime: number;
  playbackRate: number;
  muted: boolean;
  play(): Promise<void> | void;
  pause(): void;
  dispose(): void;
}

export interface DecodedAudio {
  durationSeconds: number;
  sampleRate: number;
  channels: Float32Array[];
}

export type Decoder = (bytes: Uint8Array) => Promise<DecodedAudio>;
export type MediaLoader = (bytes: Uint8Array, fileName: string) => Promise<AudioMedia>;

/** Decode lewat OfflineAudioContext (tidak membuka perangkat audio). Salinan byte dipakai karena decodeAudioData melepas buffer. */
export const decodeWithWebAudio: Decoder = async (bytes) => {
  const ctx = new OfflineAudioContext(1, 1, 44100);
  const copy = bytes.slice().buffer as ArrayBuffer;
  let buf: AudioBuffer;
  try {
    buf = await ctx.decodeAudioData(copy);
  } catch (e) {
    throw new Error(`Format audio tidak dapat didecode oleh WebView2 (mp3/wav/m4a didukung; format lain tidak dijamin). ${e instanceof Error ? e.message : ""}`.trim());
  }
  const channels: Float32Array[] = [];
  for (let c = 0; c < buf.numberOfChannels; c++) channels.push(buf.getChannelData(c));
  return { durationSeconds: buf.duration, sampleRate: buf.sampleRate, channels };
};

/**
 * Elemen <audio> dari Blob URL. CSP harus mengizinkan `media-src 'self' blob:` (lihat docs/packages/audio.md).
 * preservesPitch = true agar kecepatan berubah tanpa mengubah nada.
 */
export const loadAudioElement: MediaLoader = (bytes, fileName) =>
  new Promise<AudioMedia>((resolve, reject) => {
    const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: mimeForFileName(fileName) }));
    const el = new Audio();
    el.preload = "auto";
    el.preservesPitch = true;
    const dispose = () => {
      el.pause();
      el.removeAttribute("src");
      el.load();
      URL.revokeObjectURL(url);
    };
    el.addEventListener("canplay", () => resolve(Object.assign(el, { dispose })), { once: true });
    el.addEventListener(
      "error",
      () => {
        URL.revokeObjectURL(url);
        reject(new Error("Elemen audio gagal memuat file. Kemungkinan: CSP memblokir blob: untuk media (butuh media-src 'self' blob:) atau format tidak didukung."));
      },
      { once: true },
    );
    el.src = url;
  });
