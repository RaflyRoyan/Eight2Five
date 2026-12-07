import type { Show } from "../../core/model";
import { AUDIO_SAMPLE_RATE, classifyAudioError, VideoExportError, type AudioSourceData } from "../../core/video";
import { audioFiles } from "../../platform/audioFiles";
import { useAudio } from "../../store/slots/audio";

export interface AudioLoadDeps {
  readBytes(path: string): Promise<Uint8Array>;
  /** Decode ke PCM pada AUDIO_SAMPLE_RATE (resampling oleh Web Audio). */
  decode(bytes: Uint8Array): Promise<AudioSourceData>;
  /** Path hasil resolusi Paket B (relatif/absolut) bila ada. */
  resolvedPath(): string | null;
}

/**
 * Paket B (features/audio) tidak mengekspor API untuk mengambil PCM mentah (hanya waveform peaks + elemen <audio>),
 * jadi export membaca ulang berkas lewat platform/audioFiles + OfflineAudioContext sendiri, tanpa mengedit paket B.
 * Path: `useAudio.resolvedPath` (hasil resolusi manager) lalu `Show.audio.absolutePath`.
 */
export const defaultAudioDeps: AudioLoadDeps = {
  readBytes: (p) => audioFiles.readBytes(p),
  async decode(bytes) {
    const ctx = new OfflineAudioContext(2, 1, AUDIO_SAMPLE_RATE);
    const buf = await ctx.decodeAudioData(bytes.slice().buffer as ArrayBuffer);
    const channels: Float32Array[] = [];
    for (let c = 0; c < buf.numberOfChannels; c++) channels.push(buf.getChannelData(c));
    return { sampleRate: buf.sampleRate, channels };
  },
  resolvedPath: () => useAudio.getState().resolvedPath,
};

/** Baca + decode audio Show. Melempar VideoExportError (audio-missing/forbidden/decode). */
export async function loadShowAudio(show: Pick<Show, "audio">, deps: AudioLoadDeps = defaultAudioDeps): Promise<AudioSourceData> {
  const ref = show.audio;
  if (!ref) throw new VideoExportError("audio-missing", "Show tidak punya audio.");
  const path = deps.resolvedPath() ?? ref.absolutePath;
  if (!path) throw new VideoExportError("audio-missing", `File audio ${ref.fileName} belum ditemukan. Relink di tab Waveform, atau ekspor tanpa audio.`);
  let bytes: Uint8Array;
  try {
    bytes = await deps.readBytes(path);
  } catch (e) {
    throw classifyAudioError(e, path);
  }
  try {
    const src = await deps.decode(bytes);
    if (src.channels.length === 0 || src.channels[0].length === 0) throw new Error("audio kosong");
    return src;
  } catch (e) {
    throw classifyAudioError(e, path);
  }
}
