import type { ClockSource } from "../../core/contracts";
import type { Positions, Show } from "../../core/model";
import { MAX_SPEED, MIN_SPEED, PlaybackClock, performanceClock } from "../../core/playback/clock";
import { positionAt, showEndCount } from "../../core/playback/positionAt";
import { createTempoMap, type TempoGrid } from "../../core/tempo";
import { useEditor } from "../../store/editor";
import { usePlayback } from "../../store/slots/playback";
import { WebAudioMetronome, type MetronomeEngine } from "./metronome";

export type FrameListener = (positions: Positions, count: number) => void;

export interface ControllerDeps {
  source?: ClockSource;
  getShow?: () => Show;
  requestFrame?: (cb: () => void) => number;
  cancelFrame?: (id: number) => void;
  metronome?: MetronomeEngine | null;
}

/** Interval minimum pembaruan `usePlayback.count` untuk UI (~10 Hz). Posisi kanvas diperbarui tiap frame secara imperatif. */
export const UI_PUSH_INTERVAL_SEC = 0.1;

/**
 * Penghubung clock murni, store `usePlayback`, kanvas (listener imperatif) dan metronom.
 * Posisi per frame TIDAK masuk store (D11): listener menerima Positions langsung dan menggeser node Konva.
 */
export class PlaybackController {
  readonly clock: PlaybackClock;
  private source: ClockSource;
  private getShow: () => Show;
  private requestFrame: (cb: () => void) => number;
  private cancelFrame: (id: number) => void;
  private metronome: MetronomeEngine | null;
  private show: Show;
  private grid: TempoGrid;
  private endCount: number;
  private raf: number | null = null;
  private lastPush = -Infinity;
  private listeners = new Set<FrameListener>();
  private unsubEditor: (() => void) | null = null;

  constructor(deps: ControllerDeps = {}) {
    this.source = deps.source ?? performanceClock;
    this.getShow = deps.getShow ?? (() => useEditor.getState().show);
    this.requestFrame = deps.requestFrame ?? ((cb) => requestAnimationFrame(cb));
    this.cancelFrame = deps.cancelFrame ?? ((id) => cancelAnimationFrame(id));
    this.metronome = deps.metronome === undefined ? new WebAudioMetronome() : deps.metronome;
    this.show = this.getShow();
    this.grid = createTempoMap(this.show);
    this.endCount = showEndCount(this.show);
    this.clock = new PlaybackClock(this.source, this.grid, this.endCount);
    const st = usePlayback.getState();
    this.clock.setSpeed(st.speed);
    this.clock.setLoop(st.loop);
    this.metronome?.setVolume(st.metronome.volume);
  }

  /** Mulai mengamati perubahan Show (tempo/set berubah → timeline dibangun ulang). Aman dipanggil dua kali. */
  attach(): void {
    if (this.unsubEditor) return;
    this.unsubEditor = useEditor.subscribe(() => this.syncShow());
  }

  detach(): void {
    this.unsubEditor?.();
    this.unsubEditor = null;
    this.stop();
  }

  /** Hanya untuk Paket B: sumber waktu berbasis AudioContext. Posisi tidak melompat. */
  setClockSource(source: ClockSource): void {
    this.source = source;
    this.clock.setSource(source);
  }

  get tempoGrid(): TempoGrid {
    this.syncShow();
    return this.grid;
  }
  get endOfShow(): number {
    this.syncShow();
    return this.endCount;
  }

  subscribe(l: FrameListener): () => void {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }

  /** Render ulang frame untuk count sekarang ke semua listener (mis. saat layer baru terpasang). */
  emitFrame(): void {
    if (this.listeners.size === 0) return;
    const count = this.clock.count();
    const positions = positionAt(this.show, count);
    for (const l of this.listeners) l(positions, count);
  }

  // ----- perintah -----

  play(): void {
    this.syncShow();
    if (this.clock.state === "playing") return;
    this.clock.play();
    this.afterCommand();
  }

  pause(): void {
    if (this.clock.state !== "playing") return;
    this.clock.pause();
    this.afterCommand();
  }

  toggle(): void {
    if (this.clock.state === "playing") this.pause();
    else this.play();
  }

  /** Kembali ke count 0, status stopped (editor aktif lagi). */
  stop(): void {
    this.clock.stop();
    this.afterCommand();
  }

  /** Scrub/lompat ke count. Status jadi "paused" bila sebelumnya stopped; playing tetap playing. */
  seek(count: number): void {
    this.syncShow();
    this.clock.seek(count);
    this.metronome?.reset();
    this.afterCommand();
  }

  /** Scrub dari slider: selalu menjeda lebih dulu (spec: scrub = paused). */
  scrubTo(count: number): void {
    this.syncShow();
    if (this.clock.state === "playing") this.clock.pause();
    this.seek(count);
  }

  setSpeed(speed: number): void {
    const v = Math.min(MAX_SPEED, Math.max(MIN_SPEED, speed));
    this.clock.setSpeed(v);
    this.metronome?.reset();
    usePlayback.getState().set({ speed: this.clock.speed });
  }

  setLoop(loop: boolean): void {
    this.clock.setLoop(loop);
    usePlayback.getState().set({ loop });
  }

  setMetronome(patch: Partial<{ enabled: boolean; volume: number }>): void {
    const cur = usePlayback.getState().metronome;
    const next = { enabled: patch.enabled ?? cur.enabled, volume: Math.min(1, Math.max(0, patch.volume ?? cur.volume)) };
    usePlayback.getState().set({ metronome: next });
    this.metronome?.setVolume(next.volume);
    this.updateMetronomeRunning();
  }

  // ----- internal -----

  private syncShow(): void {
    const show = this.getShow();
    if (show === this.show) return;
    const wasActive = this.clock.state !== "stopped";
    this.show = show;
    this.grid = createTempoMap(show);
    this.endCount = showEndCount(show);
    this.clock.setTimeline(this.grid, this.endCount);
    this.metronome?.setGrid(this.grid);
    // Dokumen lain dibuka/diganti saat playback aktif: berhenti dan kembali ke count 0.
    if (wasActive) this.stop();
  }

  private updateMetronomeRunning(): void {
    if (!this.metronome) return;
    const on = this.clock.state === "playing" && usePlayback.getState().metronome.enabled;
    if (on) {
      this.metronome.start(this.grid, {
        musicSeconds: () => this.clock.seconds(),
        speed: () => this.clock.speed,
        endSeconds: () => this.clock.windowEndSeconds(),
      });
    } else {
      this.metronome.stop();
    }
  }

  private afterCommand(): void {
    const snap = this.clock.update();
    usePlayback.getState().set({ status: snap.status, count: snap.count });
    this.lastPush = this.source.nowSeconds();
    this.emitFrame();
    this.updateMetronomeRunning();
    if (snap.status === "playing") this.schedule();
    else this.cancel();
  }

  private schedule(): void {
    if (this.raf === null) this.raf = this.requestFrame(this.frame);
  }
  private cancel(): void {
    if (this.raf !== null) this.cancelFrame(this.raf);
    this.raf = null;
  }

  private frame = (): void => {
    this.raf = null;
    const snap = this.clock.update();
    if (snap.event === "wrapped") this.metronome?.reset();
    const now = this.source.nowSeconds();
    if (snap.event === "ended" || snap.status !== usePlayback.getState().status) {
      this.afterCommand(); // sinkronkan status/count ke store, matikan metronom
      return;
    }
    this.emitFrame();
    if (now - this.lastPush >= UI_PUSH_INTERVAL_SEC) {
      this.lastPush = now;
      usePlayback.getState().set({ count: snap.count });
    }
    if (snap.status === "playing") this.schedule();
  };
}

let instance: PlaybackController | null = null;
/** Singleton aplikasi. */
export function getPlaybackController(): PlaybackController {
  if (!instance) {
    instance = new PlaybackController();
    instance.attach();
  }
  return instance;
}
