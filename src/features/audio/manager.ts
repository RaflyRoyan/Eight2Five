import type { ClockSource } from "../../core/contracts";
import type { AudioRef, Show } from "../../core/model";
import {
  AudioClockSource,
  buildAudioRef,
  computeTrackPeaks,
  countToAudioSeconds,
  planAudioSync,
  resolveAudioRef,
} from "../../core/audio";
import { performanceClock } from "../../core/playback/clock";
import { createTempoMap, type TempoGrid } from "../../core/tempo";
import { useEditor } from "../../store/editor";
import { useAudio } from "../../store/slots/audio";
import { isEditingLocked, usePlayback } from "../../store/slots/playback";
import type { AudioFilesApi } from "../../platform/audioFiles";
import type { AudioMedia, Decoder, MediaLoader } from "./media";

/** Bagian PlaybackController yang dipakai (API publik Paket A). */
export interface ControllerLike {
  subscribe(l: (positions: unknown, count: number) => void): () => void;
  setClockSource(src: ClockSource): void;
  seek(count: number): void;
  play(): void;
  pause(): void;
}

export interface AudioManagerDeps {
  files: AudioFilesApi;
  decode: Decoder;
  loadMedia: MediaLoader;
  controller: ControllerLike;
  pickFile: () => Promise<string | null>;
  now?: () => number;
}

interface CachedDecode {
  size: number;
  durationSeconds: number;
  sampleRate: number;
  peaks: Float32Array;
}
const CACHE_LIMIT = 3;
/** Setelah seek/start, drift tidak dikoreksi lagi selama jeda ini (tunggu buffer). */
const SETTLE_SECONDS = 0.35;

const fileKey = (r: AudioRef | null) => (r ? `${r.fileName}|${r.relativePath ?? ""}|${r.absolutePath ?? ""}` : "");
const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e));
const errKind = (e: unknown): string => (e && typeof e === "object" && "kind" in e ? String((e as { kind: unknown }).kind) : "other");

/**
 * Menghubungkan Show.audio -> resolusi file -> decode/peaks (cache) -> elemen audio -> ClockSource Paket A.
 * Lihat docs/packages/audio.md bagian "Desain sinkron".
 */
export class AudioManager {
  private gen = 0;
  private cache = new Map<string, CachedDecode>();
  private media: AudioMedia | null = null;
  private source: AudioClockSource | null = null;
  private grid: TempoGrid;
  private gridDeps: { t: unknown; ts: unknown; tm: unknown } | null = null;
  private lastKey = "";
  private lastDrill: string | null = null;
  private settleUntil = 0;
  private unsubs: (() => void)[] = [];
  private now: () => number;

  constructor(private deps: AudioManagerDeps) {
    this.now = deps.now ?? (() => performance.now() / 1000);
    this.grid = this.gridFor(useEditor.getState().show);
  }

  start(): void {
    if (this.unsubs.length) return;
    this.unsubs.push(useEditor.subscribe(() => void this.onEditorChange()));
    this.unsubs.push(this.deps.controller.subscribe((_p, count) => this.sync(count)));
    void this.onEditorChange();
  }

  stop(): void {
    this.unsubs.forEach((u) => u());
    this.unsubs = [];
    this.gen++;
    this.teardown();
    useAudio.getState().set({ track: null, status: "none", error: null, resolvedPath: null, relinkPrompt: false });
    this.lastKey = "";
    this.lastDrill = null;
  }

  // ---------- aksi pengguna ----------

  /** Pilih file lewat dialog dan simpan ke Show.audio. Mengembalikan pesan error atau null. */
  async chooseAudio(): Promise<string | null> {
    if (isEditingLocked()) return "Hentikan playback (Stop) sebelum mengganti audio.";
    const path = await this.deps.pickFile();
    if (!path) return null;
    const cur = useEditor.getState().show.audio;
    this.applyRef(buildAudioRef(path, useEditor.getState().filePath, cur?.offsetSeconds ?? 0));
    return null;
  }

  /** Pilih ulang file yang hilang; offset lama dipertahankan. */
  relink(): Promise<string | null> {
    return this.chooseAudio();
  }

  removeAudio(): string | null {
    if (isEditingLocked()) return "Hentikan playback (Stop) sebelum menghapus audio.";
    useEditor.getState().patchShow({ audio: null });
    return null;
  }

  setOffset(offsetSeconds: number): string | null {
    const ref = useEditor.getState().show.audio;
    if (!ref || !Number.isFinite(offsetSeconds)) return null;
    if (isEditingLocked()) return "Hentikan playback (Stop) sebelum mengubah offset.";
    this.applyRef({ ...ref, offsetSeconds });
    return null;
  }

  dismissRelink(): void {
    useAudio.getState().set({ relinkPrompt: false });
  }

  /** Uji penyelarasan: putar dari count 1 (0) selama `seconds`. Nyalakan Metronom untuk membandingkan klik dengan audio. */
  previewFromStart(seconds = 6): void {
    if (useAudio.getState().status !== "ready") return;
    const c = this.deps.controller;
    c.seek(0);
    c.play();
    setTimeout(() => {
      if (usePlayback.getState().status === "playing") c.pause();
    }, seconds * 1000);
  }

  private applyRef(ref: AudioRef): void {
    const cur = useEditor.getState().show.audio;
    if (cur && cur.offsetSeconds === ref.offsetSeconds && fileKey(cur) === fileKey(ref)) {
      // File sama dipilih lagi (mis. setelah izin/berkas diperbaiki): muat ulang bila belum siap.
      if (useAudio.getState().status !== "ready") {
        this.lastKey = "";
        void this.onEditorChange();
      }
      return;
    }
    useEditor.getState().patchShow({ audio: ref });
  }

  // ---------- reaksi terhadap perubahan Show ----------

  private gridFor(show: Show): TempoGrid {
    const d = { t: show.tempo, ts: show.timeSignature, tm: show.tempoMap };
    if (!this.gridDeps || this.gridDeps.t !== d.t || this.gridDeps.ts !== d.ts || this.gridDeps.tm !== d.tm) {
      this.gridDeps = d;
      this.grid = createTempoMap(show);
    }
    return this.grid;
  }

  /** Dipanggil tiap perubahan editor: hanya bertindak bila Show.audio / lokasi .drill / tempo berubah. */
  async onEditorChange(): Promise<void> {
    const { show, filePath } = useEditor.getState();
    this.gridFor(show);
    const ref = show.audio;
    const key = fileKey(ref);
    if (key === this.lastKey && filePath === this.lastDrill) {
      // Hanya offset (atau tidak ada perubahan audio): perbarui ref dan posisi audio, tanpa decode ulang.
      const t = useAudio.getState().track;
      if (ref && t && t.ref !== ref) useAudio.getState().set({ track: { ...t, ref } });
      this.sync(usePlayback.getState().count);
      return;
    }
    this.lastKey = key;
    this.lastDrill = filePath;
    await this.load(ref, filePath);
  }

  private teardown(): void {
    if (this.source) this.deps.controller.setClockSource(performanceClock); // kembali ke default, posisi tidak melompat
    this.source = null;
    try {
      this.media?.dispose();
    } catch {
      /* abaikan */
    }
    this.media = null;
  }

  private async load(ref: AudioRef | null, drillPath: string | null): Promise<void> {
    const my = ++this.gen;
    const st = useAudio.getState();
    this.teardown();
    if (!ref) {
      st.set({ track: null, status: "none", error: null, resolvedPath: null, relinkPrompt: false });
      return;
    }
    st.set({ track: null, status: "loading", error: null, resolvedPath: null, relinkPrompt: false });
    let bytes: Uint8Array | null = null;
    try {
      const res = await resolveAudioRef(ref, drillPath, async (p) => {
        try {
          bytes = await this.deps.files.readBytes(p);
          return true;
        } catch (e) {
          if (errKind(e) === "not-found") return false;
          throw e;
        }
      });
      if (my !== this.gen) return;
      if (res.status === "missing" || !bytes) {
        st.set({ status: "missing", error: `File audio "${ref.fileName}" tidak ditemukan.`, relinkPrompt: true });
        return;
      }
      const data: Uint8Array = bytes;
      const path = res.path;
      let hit = this.cache.get(path);
      if (!hit || hit.size !== data.length) {
        const dec = await this.deps.decode(data);
        if (my !== this.gen) return;
        hit = {
          size: data.length,
          durationSeconds: dec.durationSeconds,
          sampleRate: dec.sampleRate,
          peaks: computeTrackPeaks(dec.channels, dec.durationSeconds),
        };
        this.cache.delete(path);
        this.cache.set(path, hit);
        while (this.cache.size > CACHE_LIMIT) this.cache.delete(this.cache.keys().next().value as string);
      }
      const media = await this.deps.loadMedia(data, ref.fileName);
      if (my !== this.gen) {
        media.dispose();
        return;
      }
      this.media = media;
      this.source = new AudioClockSource(media, this.now);
      this.deps.controller.setClockSource(this.source);
      st.set({
        track: { ref: useEditor.getState().show.audio ?? ref, durationSeconds: hit.durationSeconds, sampleRate: hit.sampleRate, peaks: hit.peaks },
        status: "ready",
        error: null,
        resolvedPath: path,
        relinkPrompt: false,
      });
      this.sync(usePlayback.getState().count);
    } catch (e) {
      if (my !== this.gen) return;
      // Izin baca ditolak: relink lewat dialog memberi izin baru. Lainnya (decode/format/CSP): hanya pesan.
      st.set({ track: null, status: "error", error: errMsg(e), relinkPrompt: errKind(e) === "forbidden" });
    }
  }

  // ---------- sinkron per frame ----------

  /** Selaraskan elemen audio dengan clock. Aman dipanggil tiap frame; tanpa audio siap tidak melakukan apa-apa. */
  sync(count: number): void {
    const media = this.media;
    const track = useAudio.getState().track;
    if (!media || !this.source || !track || useAudio.getState().status !== "ready") return;
    const pb = usePlayback.getState();
    const expected = countToAudioSeconds(this.grid, count, track.ref.offsetSeconds);
    const plan = planAudioSync({
      clockPlaying: pb.status === "playing",
      expected,
      durationSeconds: track.durationSeconds,
      audioPaused: media.paused,
      audioCurrent: media.currentTime,
      speed: pb.speed,
      settling: this.now() < this.settleUntil,
    });
    let jumped = false;
    if (plan.seekTo !== null) {
      media.currentTime = plan.seekTo;
      this.settleUntil = this.now() + SETTLE_SECONDS;
      jumped = true;
    }
    if (media.playbackRate !== plan.rate) {
      media.playbackRate = plan.rate;
      jumped = true;
    }
    if (media.muted !== plan.muted) media.muted = plan.muted;
    if (plan.transport === "play" && media.paused) {
      this.settleUntil = this.now() + SETTLE_SECONDS;
      jumped = true;
      void Promise.resolve(media.play()).catch((e) => {
        useAudio.getState().set({ error: `Audio tidak dapat diputar: ${errMsg(e)}` });
      });
    } else if (plan.transport === "pause" && !media.paused) {
      media.pause();
      jumped = true;
    }
    if (jumped) this.source.markDiscontinuity();
  }
}
