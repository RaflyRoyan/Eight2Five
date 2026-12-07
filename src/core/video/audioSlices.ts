/**
 * Potongan audio untuk dimasukkan ke AudioEncoder. Konvensi offset mengikuti core/audio:
 * audioTime = waktuVideo + offsetSeconds (offset positif = audio mulai lebih awal dari count 0).
 * Kecepatan selalu 1.0x. Di luar rentang audio: hening (nol). Audio lebih panjang dari video: terpotong.
 */

export const AUDIO_CHUNK_SAMPLES = 1024;

export interface AudioSourceData {
  sampleRate: number;
  /** Planar, satu Float32Array per kanal (panjang sama). */
  channels: Float32Array[];
}

export interface AudioChunkPlan {
  index: number;
  /** Indeks sampel pertama pada timeline VIDEO (0 = frame 0). */
  startSample: number;
  length: number;
  timestampUs: number;
}

export const totalAudioSamples = (videoSeconds: number, sampleRate: number): number => Math.max(0, Math.round(videoSeconds * sampleRate));

export function audioChunkCount(totalSamples: number, chunkSamples = AUDIO_CHUNK_SAMPLES): number {
  return Math.ceil(totalSamples / chunkSamples);
}

export function audioChunkAt(index: number, totalSamples: number, sampleRate: number, chunkSamples = AUDIO_CHUNK_SAMPLES): AudioChunkPlan {
  const startSample = index * chunkSamples;
  return {
    index,
    startSample,
    length: Math.max(0, Math.min(chunkSamples, totalSamples - startSample)),
    timestampUs: Math.round((startSample * 1_000_000) / sampleRate),
  };
}

/**
 * Isi satu potongan: untuk sampel k pada timeline video, ambil sampel sumber di
 * round((startSample + k) / outRate * srcRate + offset * srcRate). Indeks di luar [0, panjang) = 0 (hening).
 * Tanpa resampling halus (nearest) bila laju beda; jalur cepat bila laju sama.
 * `outChannels` 1 atau 2: mono diduplikasi ke 2 kanal; kanal > 2 hanya dua pertama.
 */
export function fillAudioChunk(
  src: AudioSourceData,
  offsetSeconds: number,
  chunk: AudioChunkPlan,
  outSampleRate: number,
  outChannels: 1 | 2 = 2,
): Float32Array[] {
  const out: Float32Array[] = [];
  const srcLen = src.channels[0]?.length ?? 0;
  for (let c = 0; c < outChannels; c++) {
    const buf = new Float32Array(chunk.length);
    const from = src.channels[Math.min(c, src.channels.length - 1)];
    if (from && srcLen > 0) {
      if (src.sampleRate === outSampleRate) {
        const base = chunk.startSample + Math.round(offsetSeconds * src.sampleRate);
        for (let k = 0; k < chunk.length; k++) {
          const j = base + k;
          if (j >= 0 && j < srcLen) buf[k] = from[j];
        }
      } else {
        const ratio = src.sampleRate / outSampleRate;
        const off = offsetSeconds * src.sampleRate;
        for (let k = 0; k < chunk.length; k++) {
          const j = Math.round((chunk.startSample + k) * ratio + off);
          if (j >= 0 && j < srcLen) buf[k] = from[j];
        }
      }
    }
    out.push(buf);
  }
  return out;
}
