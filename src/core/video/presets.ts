import type { VideoExportOptions } from "../contracts";

export type Resolution = VideoExportOptions["resolution"];

export interface Size {
  width: number;
  height: number;
}

export const RESOLUTIONS: Record<Resolution, Size> = {
  "720p": { width: 1280, height: 720 },
  "1080p": { width: 1920, height: 1080 },
};

export const resolutionSize = (r: Resolution): Size => ({ ...RESOLUTIONS[r] });

/** Bitrate video default (bps) untuk 30 fps: gambar vektor datar, jadi cukup rendah. */
export const DEFAULT_VIDEO_BITRATE: Record<Resolution, number> = { "720p": 4_000_000, "1080p": 8_000_000 };
export const defaultVideoBitrate = (r: Resolution): number => DEFAULT_VIDEO_BITRATE[r];

export const AUDIO_CODEC = "mp4a.40.2"; // AAC-LC
export const AUDIO_SAMPLE_RATE = 48_000;
export const AUDIO_CHANNELS = 2;
export const AUDIO_BITRATE = 128_000;

/** Level H.264 (Annex A): [levelIdc, maxMacroblocksPerSecond, maxFrameSizeInMacroblocks]. */
const H264_LEVELS: ReadonlyArray<[number, number, number]> = [
  [0x1e, 40_500, 1_620], // 3.0
  [0x1f, 108_000, 3_600], // 3.1
  [0x20, 216_000, 5_120], // 3.2
  [0x28, 245_760, 8_192], // 4.0
  [0x29, 245_760, 8_192], // 4.1
  [0x2a, 522_240, 8_704], // 4.2
  [0x32, 589_824, 22_080], // 5.0
  [0x33, 983_040, 36_864], // 5.1
  [0x34, 2_073_600, 36_864], // 5.2
];

/** Level H.264 terkecil yang memuat ukuran dan fps. Melebihi semuanya: 5.2. */
export function h264LevelIdc(width: number, height: number, fps: number): number {
  const mbs = Math.ceil(width / 16) * Math.ceil(height / 16);
  const mbps = mbs * fps;
  for (const [idc, maxMbps, maxFs] of H264_LEVELS) if (mbps <= maxMbps && mbs <= maxFs) return idc;
  return 0x34;
}

const hex2 = (n: number) => n.toString(16).padStart(2, "0");

/**
 * Kandidat string codec H.264 (`avc1.PPCCLL`), urut preferensi: High, Main, Baseline.
 * 720p30 -> level 3.1 (`avc1.64001f`), 1080p30 -> level 4.0 (`avc1.640028`).
 * Pemanggil memakai yang pertama yang lolos `VideoEncoder.isConfigSupported`.
 */
export function h264CodecCandidates(width: number, height: number, fps: number): string[] {
  const level = hex2(h264LevelIdc(width, height, fps));
  return [`avc1.6400${level}`, `avc1.4d00${level}`, `avc1.4200${level}`];
}
