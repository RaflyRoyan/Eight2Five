/** Rentang kecepatan yang didengar; di luar ini audio dibisukan (pitch/kualitas tak terjamin), clock tetap berjalan. */
export const AUDIO_MIN_SPEED = 0.5;
export const AUDIO_MAX_SPEED = 1.5;
/** Selisih (detik) antara posisi audio dan posisi yang diharapkan sebelum audio di-seek paksa saat playing. */
export const DRIFT_TOLERANCE_SECONDS = 0.08;
/** Toleransi saat dijeda/scrub (audio diposisikan dulu supaya Putar langsung bunyi). */
export const IDLE_TOLERANCE_SECONDS = 0.02;

export interface SyncInput {
  /** Clock playback berstatus "playing". */
  clockPlaying: boolean;
  /** Posisi audio yang diharapkan (detik) = detikMusik + offset; bisa negatif / melebihi durasi. */
  expected: number;
  durationSeconds: number;
  audioPaused: boolean;
  audioCurrent: number;
  speed: number;
  /** Audio baru saja di-seek/dimulai: jangan seek paksa lagi (tunggu buffer). */
  settling?: boolean;
}

export interface SyncPlan {
  /** Posisi baru untuk elemen audio, atau null. Lakukan seek DULU, lalu play/pause. */
  seekTo: number | null;
  /** "play" = pastikan berjalan, "pause" = pastikan berhenti, null = biarkan. */
  transport: "play" | "pause" | null;
  rate: number;
  muted: boolean;
}

export const isSpeedAudible = (speed: number): boolean => speed >= AUDIO_MIN_SPEED - 1e-9 && speed <= AUDIO_MAX_SPEED + 1e-9;

const clampSeek = (t: number, duration: number) => Math.min(Math.max(0, t), Math.max(0, duration - 0.001));

/**
 * Keputusan sinkron murni (dipanggil tiap frame dan tiap perintah).
 * - Playing dan expected di dalam audio: audio harus berjalan di `expected`; seek bila beda > DRIFT_TOLERANCE.
 * - Playing tapi expected < 0 (offset negatif, belum waktunya) atau >= durasi: audio dijeda; clock jalan terus.
 * - Tidak playing: audio dijeda dan diposisikan ke expected (bila di dalam rentang) agar Putar langsung bunyi.
 */
export function planAudioSync(i: SyncInput): SyncPlan {
  const inside = i.expected >= 0 && i.expected < i.durationSeconds;
  const base = { rate: i.speed, muted: !isSpeedAudible(i.speed) };
  if (i.clockPlaying && inside) {
    const drifted = i.audioPaused || (!i.settling && Math.abs(i.audioCurrent - i.expected) > DRIFT_TOLERANCE_SECONDS);
    return { ...base, seekTo: drifted ? clampSeek(i.expected, i.durationSeconds) : null, transport: "play" };
  }
  const idleSeek = inside && Math.abs(i.audioCurrent - i.expected) > IDLE_TOLERANCE_SECONDS ? clampSeek(i.expected, i.durationSeconds) : null;
  return { ...base, seekTo: idleSeek, transport: i.audioPaused ? null : "pause" };
}
