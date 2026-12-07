import {
  AUDIO_BITRATE,
  AUDIO_CHANNELS,
  AUDIO_CODEC,
  AUDIO_SAMPLE_RATE,
  DEFAULT_FPS,
  defaultVideoBitrate,
  h264CodecCandidates,
  RESOLUTIONS,
  type Resolution,
} from "../../core/video";

interface SupportResult {
  supported?: boolean;
}
/** Bentuk minimal VideoEncoder/AudioEncoder statis (hanya isConfigSupported). */
export interface WebCodecsEnv {
  VideoEncoder?: { isConfigSupported(config: unknown): Promise<SupportResult> };
  AudioEncoder?: { isConfigSupported(config: unknown): Promise<SupportResult> };
}

export interface VideoSupportReport {
  /** VideoEncoder dan AudioEncoder ada di global. */
  webCodecs: boolean;
  video: Record<Resolution, { supported: boolean; codec: string | null }>;
  audio: { aac: boolean };
}

async function supports(api: { isConfigSupported(c: unknown): Promise<SupportResult> } | undefined, config: unknown): Promise<boolean> {
  if (!api) return false;
  try {
    return (await api.isConfigSupported(config)).supported === true;
  } catch {
    return false; // TypeError untuk konfigurasi tidak valid = tidak didukung
  }
}

/**
 * Periksa dukungan encoder di mesin ini (WebView2: H.264 bergantung OS). Dipakai dialog sebelum mulai,
 * dan dapat dipanggil integrator di aplikasi nyata (mis. dari konsol devtools:
 * `await probeVideoSupport()`) untuk melihat codec/resolusi yang jalan.
 */
export async function probeVideoSupport(env: WebCodecsEnv = globalThis as unknown as WebCodecsEnv, fps: number = DEFAULT_FPS): Promise<VideoSupportReport> {
  const report: VideoSupportReport = {
    webCodecs: !!env.VideoEncoder && !!env.AudioEncoder,
    video: { "720p": { supported: false, codec: null }, "1080p": { supported: false, codec: null } },
    audio: { aac: false },
  };
  if (env.VideoEncoder) {
    for (const res of Object.keys(RESOLUTIONS) as Resolution[]) {
      const { width, height } = RESOLUTIONS[res];
      for (const codec of h264CodecCandidates(width, height, fps)) {
        const ok = await supports(env.VideoEncoder, {
          codec,
          width,
          height,
          bitrate: defaultVideoBitrate(res),
          framerate: fps,
          avc: { format: "avc" },
        });
        if (ok) {
          report.video[res] = { supported: true, codec };
          break;
        }
      }
    }
  }
  report.audio.aac = await supports(env.AudioEncoder, {
    codec: AUDIO_CODEC,
    sampleRate: AUDIO_SAMPLE_RATE,
    numberOfChannels: AUDIO_CHANNELS,
    bitrate: AUDIO_BITRATE,
  });
  return report;
}
