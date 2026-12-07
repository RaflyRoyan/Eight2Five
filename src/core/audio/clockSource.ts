import type { ClockSource } from "../contracts";

/** Bagian elemen audio (HTMLAudioElement) yang dipakai adapter; mudah dipalsukan di test. */
export interface AudioClockElement {
  readonly currentTime: number;
  readonly paused: boolean;
  readonly ended: boolean;
  readonly playbackRate: number;
  /** HTMLMediaElement.readyState (>= 3 = cukup data untuk jalan). */
  readonly readyState: number;
}

/** Selisih (detik, waktu nyata) antara audio dan clock di atas ini dianggap lompatan (seek), bukan drift: pasang ulang acuan. */
export const REBASE_THRESHOLD_SECONDS = 0.25;
/** Maks. pelambatan/percepatan clock saat mengejar audio (fraksi dari detik nyata). */
export const MAX_SLEW = 0.25;

/**
 * ClockSource berbasis audio (D12). Kontrak ClockSource: detik monoton dengan laju = waktu nyata (PlaybackClock sendiri
 * mengalikan kecepatan), sedangkan `audio.currentTime` maju sebesar `playbackRate` per detik nyata dan melompat saat seek.
 *
 * Desain: akumulator `acc` maju mulus mengikuti jam nyata (`now`) sehingga animasi tidak bergetar oleh granularitas
 * currentTime. Saat audio benar-benar berjalan, `acc` dikoreksi perlahan (slew <= MAX_SLEW) ke target
 * `accBase + (currentTime - audioBase) / rate`, jadi clock mengikuti audio (anti-drift) tanpa lompatan.
 * Saat audio tidak berjalan (jeda, pre-roll offset negatif, audio habis, buffering) clock tetap maju dengan jam nyata.
 * Monoton: `acc` tidak pernah turun. Lompatan audio (seek, loop, rate berubah) > REBASE_THRESHOLD hanya memasang ulang
 * acuan (audioBase/accBase) tanpa menggeser `acc`; `markDiscontinuity()` melakukan hal yang sama secara eksplisit.
 */
export class AudioClockSource implements ClockSource {
  private acc = 0;
  private lastNow: number | null = null;
  private ref: { audioBase: number; accBase: number; rate: number } | null = null;

  constructor(
    private audio: AudioClockElement,
    private now: () => number = () => performance.now() / 1000,
  ) {}

  /** Panggil setelah mengubah currentTime/playbackRate dari luar: acuan lama tidak berlaku. */
  markDiscontinuity(): void {
    this.ref = null;
  }

  private running(): boolean {
    return !this.audio.paused && !this.audio.ended && this.audio.readyState >= 3 && Number.isFinite(this.audio.currentTime);
  }

  nowSeconds(): number {
    const t = this.now();
    const dt = this.lastNow === null ? 0 : Math.max(0, t - this.lastNow);
    this.lastNow = t;
    this.acc += dt;
    if (!this.running()) {
      this.ref = null;
      return this.acc;
    }
    const rate = this.audio.playbackRate > 0 ? this.audio.playbackRate : 1;
    const cur = this.audio.currentTime;
    if (!this.ref || this.ref.rate !== rate) {
      this.ref = { audioBase: cur, accBase: this.acc, rate };
      return this.acc;
    }
    const target = this.ref.accBase + (cur - this.ref.audioBase) / rate;
    const err = target - this.acc;
    if (Math.abs(err) > REBASE_THRESHOLD_SECONDS) {
      this.ref = { audioBase: cur, accBase: this.acc, rate };
      return this.acc;
    }
    this.acc += Math.min(Math.max(err, -MAX_SLEW * dt), MAX_SLEW * dt);
    return this.acc;
  }
}
