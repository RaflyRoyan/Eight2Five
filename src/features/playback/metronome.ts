import { BeatScheduler, type ScheduledBeat } from "../../core/playback/beatScheduler";
import type { TempoGrid } from "../../core/tempo";

/** Sumber waktu musik untuk metronom (dibaca tiap tick penjadwal). */
export interface MetronomeFeed {
  /** Detik musik sekarang. */
  musicSeconds(): number;
  /** Faktor kecepatan (detik musik per detik nyata). */
  speed(): number;
  /** Ketukan pada/setelah detik musik ini tidak dijadwalkan (akhir pertunjukan/loop). */
  endSeconds(): number;
}

export interface MetronomeEngine {
  start(grid: TempoGrid, feed: MetronomeFeed): void;
  stop(): void;
  /** Panggil saat seek / ubah kecepatan / loop-wrap: jadwal dihitung ulang dari posisi sekarang. */
  reset(): void;
  setGrid(grid: TempoGrid): void;
  setVolume(volume: number): void;
}

const LOOKAHEAD_SEC = 0.12; // jendela penjadwalan (waktu AudioContext)
const TICK_MS = 25; // interval timer
const MAX_LATE_SEC = 0.05; // ketukan yang terlambat <= ini tetap dibunyikan segera

/**
 * Metronom Web Audio, pola "A tale of two clocks": timer JS yang kasar (setInterval 25 ms)
 * menjadwalkan osilator pada waktu AudioContext yang presisi, LOOKAHEAD ke depan.
 * Posisi musik dibaca ulang dari feed tiap tick, jadi tidak drift terhadap clock playback.
 * Tidak dapat diuji otomatis (butuh audio device); logika waktunya ada di BeatScheduler (teruji).
 */
export class WebAudioMetronome implements MetronomeEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private scheduler: BeatScheduler | null = null;
  private feed: MetronomeFeed | null = null;
  private volume = 0.5;

  start(grid: TempoGrid, feed: MetronomeFeed): void {
    this.stop();
    const Ctor = globalThis.AudioContext ?? (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    if (!this.ctx) {
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
    }
    this.master!.gain.value = this.volume;
    void this.ctx.resume();
    this.feed = feed;
    this.scheduler = new BeatScheduler(grid);
    this.scheduler.reset(feed.musicSeconds());
    this.timer = setInterval(() => this.tick(), TICK_MS);
    this.tick();
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.scheduler = null;
    this.feed = null;
  }

  reset(): void {
    if (this.scheduler && this.feed) this.scheduler.reset(this.feed.musicSeconds());
  }

  setGrid(grid: TempoGrid): void {
    this.scheduler?.setGrid(grid);
    this.reset();
  }

  setVolume(volume: number): void {
    this.volume = Math.min(1, Math.max(0, volume));
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.01);
  }

  private tick(): void {
    const { ctx, scheduler, feed } = this;
    if (!ctx || !scheduler || !feed) return;
    const ctxNow = ctx.currentTime;
    const music = feed.musicSeconds();
    const speed = feed.speed();
    const horizon = Math.min(music + LOOKAHEAD_SEC * speed, feed.endSeconds());
    for (const b of scheduler.collect(horizon)) {
      let when = ctxNow + (b.seconds - music) / speed;
      if (when < ctxNow) {
        if (ctxNow - when > MAX_LATE_SEC) continue;
        when = ctxNow;
      }
      this.click(b, when);
    }
  }

  private click(b: ScheduledBeat, when: number): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.frequency.value = b.accent ? 1500 : 1000;
    env.gain.setValueAtTime(0.0001, when);
    env.gain.exponentialRampToValueAtTime(b.accent ? 1 : 0.6, when + 0.002);
    env.gain.exponentialRampToValueAtTime(0.0001, when + 0.05);
    osc.connect(env).connect(this.master!);
    osc.start(when);
    osc.stop(when + 0.06);
  }
}
