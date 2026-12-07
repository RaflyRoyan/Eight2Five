import type { ClockSource, PlaybackStatus, TempoMap } from "../contracts";

export const MIN_SPEED = 0.25;
export const MAX_SPEED = 2;

/** Default: performance.now() dalam detik. */
export const performanceClock: ClockSource = { nowSeconds: () => performance.now() / 1000 };

export type ClockEvent = "wrapped" | "ended" | null;

export interface ClockSnapshot {
  status: PlaybackStatus;
  count: number;
  /** Detik musik sejak count 0. */
  seconds: number;
  /** Kejadian sejak `update()` sebelumnya: loop kembali ke awal, atau mencapai akhir tanpa loop. */
  event: ClockEvent;
}

/**
 * Clock playback murni (tanpa DOM/React): posisi = anchor + (waktu sumber - anchor sumber) * kecepatan,
 * dalam detik musik; count diturunkan lewat TempoMap sehingga mengikuti perubahan tempo.
 * Ubah kecepatan/seek selalu memasang anchor baru, jadi posisi tidak melompat.
 *
 * Status: play -> "playing"; pause -> "paused"; stop -> "stopped" di count 0; seek dari "stopped" -> "paused";
 * mencapai akhir tanpa loop -> "paused" di count akhir (play lagi mengulang dari awal).
 */
export class PlaybackClock {
  private status: PlaybackStatus = "stopped";
  private anchorSource = 0;
  private anchorSeconds = 0;
  private _speed = 1;
  private _loop = false;
  private loopRange: [number, number] | null = null;

  constructor(
    private source: ClockSource,
    private tempo: TempoMap,
    private endCount: number,
  ) {}

  get state(): PlaybackStatus {
    return this.status;
  }
  get speed(): number {
    return this._speed;
  }
  get loop(): boolean {
    return this._loop;
  }

  private endSeconds(): number {
    return this.tempo.countToSeconds(this.loopRange && this._loop ? this.loopRange[1] : this.endCount);
  }
  private loopStartSeconds(): number {
    return this.tempo.countToSeconds(this.loopRange ? this.loopRange[0] : 0);
  }

  private raw(): number {
    return this.status === "playing" ? this.anchorSeconds + (this.source.nowSeconds() - this.anchorSource) * this._speed : this.anchorSeconds;
  }
  private anchorAt(seconds: number): void {
    this.anchorSeconds = seconds;
    this.anchorSource = this.source.nowSeconds();
  }

  /** Detik musik tempat playback akan berhenti/loop (akhir pertunjukan atau akhir rentang loop). */
  windowEndSeconds(): number {
    return this.endSeconds();
  }

  /** Detik musik sekarang (tanpa efek samping, belum menangani akhir/loop). */
  seconds(): number {
    return this.raw();
  }

  /** Count sekarang (tanpa efek samping). */
  count(): number {
    return this.tempo.secondsToCount(this.raw());
  }

  /** Maju-kan keadaan (loop/akhir) dan kembalikan potret. Panggil tiap frame. */
  update(): ClockSnapshot {
    let event: ClockEvent = null;
    if (this.status === "playing") {
      let s = this.raw();
      const end = this.endSeconds();
      if (s >= end) {
        const start = this.loopStartSeconds();
        if (this._loop && end > start) {
          s = start + ((s - start) % (end - start));
          this.anchorAt(s);
          event = "wrapped";
        } else {
          this.anchorSeconds = Math.min(s, end);
          this.status = "paused";
          event = "ended";
        }
      }
    }
    const seconds = this.raw();
    return { status: this.status, count: this.tempo.secondsToCount(seconds), seconds, event };
  }

  play(): void {
    if (this.status === "playing") return;
    const atEnd = this.tempo.secondsToCount(this.anchorSeconds) >= this.endCount - 1e-9;
    if (this.status === "stopped" || atEnd) this.anchorSeconds = this._loop ? this.loopStartSeconds() : 0;
    this.status = "playing";
    this.anchorAt(this.anchorSeconds);
  }

  pause(): void {
    if (this.status !== "playing") return;
    this.update();
    if (this.status === "playing") {
      this.anchorSeconds = this.raw();
      this.status = "paused";
    }
  }

  /** Kembali ke count 0, status stopped. */
  stop(): void {
    this.status = "stopped";
    this.anchorSeconds = 0;
    this.anchorAt(0);
  }

  /** Lompat ke count (di-clamp 0..akhir). Dari "stopped" jadi "paused"; playing tetap playing. */
  seek(count: number): void {
    const c = Math.min(this.endCount, Math.max(0, Number.isFinite(count) ? count : 0));
    if (this.status === "stopped") this.status = "paused";
    this.anchorAt(this.tempo.countToSeconds(c));
  }

  /** Kecepatan di-clamp 0.25..2; posisi tidak melompat. */
  setSpeed(speed: number): void {
    const v = Math.min(MAX_SPEED, Math.max(MIN_SPEED, Number.isFinite(speed) ? speed : 1));
    const s = this.raw();
    this._speed = v;
    this.anchorAt(s);
  }

  setLoop(loop: boolean): void {
    const s = this.raw();
    this._loop = loop;
    this.anchorAt(s);
  }

  /** Rentang loop [dari, sampai] dalam count; null = seluruh pertunjukan. */
  setLoopRange(range: [number, number] | null): void {
    this.loopRange = range && range[1] > range[0] ? [range[0], range[1]] : null;
  }

  /** Ganti tempo map / panjang pertunjukan (mis. Show berubah); count dipertahankan (di-clamp). */
  setTimeline(tempo: TempoMap, endCount: number): void {
    const c = this.count();
    this.tempo = tempo;
    this.endCount = endCount;
    const nc = Math.min(endCount, Math.max(0, c));
    this.anchorAt(tempo.countToSeconds(nc));
  }

  /** Ganti sumber waktu (mis. AudioContext dari Paket B) tanpa melompat posisi. */
  setSource(source: ClockSource): void {
    const s = this.raw();
    this.source = source;
    this.anchorAt(s);
  }
}
