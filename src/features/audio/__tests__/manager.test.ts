import { beforeEach, describe, expect, it, vi } from "vitest";
import { AudioClockSource } from "../../../core/audio";
import type { ClockSource } from "../../../core/contracts";
import { performanceClock } from "../../../core/playback/clock";
import { createEmptyShow } from "../../../core/project";
import { useEditor } from "../../../store/editor";
import { useAudio } from "../../../store/slots/audio";
import { usePlayback } from "../../../store/slots/playback";
import { AudioFileError } from "../../../platform/audioFiles";
import { AudioManager, type ControllerLike } from "../manager";
import type { AudioMedia } from "../media";

class FakeMedia implements AudioMedia {
  currentTime = 0;
  paused = true;
  ended = false;
  playbackRate = 1;
  readyState = 4;
  muted = false;
  playCalls = 0;
  disposed = false;
  play() {
    this.paused = false;
    this.playCalls++;
  }
  pause() {
    this.paused = true;
  }
  dispose() {
    this.disposed = true;
  }
}

const settle = () => new Promise((r) => setTimeout(r, 0));

function setup(opts: { files?: Record<string, "ok" | "forbidden" | "boom">; decodeFails?: boolean; pick?: string | null } = {}) {
  const files = opts.files ?? {};
  const reads: string[] = [];
  const medias: FakeMedia[] = [];
  const sources: ClockSource[] = [];
  const clock = { t: 0 };
  let listener: ((p: unknown, c: number) => void) | null = null;
  const controller: ControllerLike = {
    subscribe: (l) => {
      listener = l;
      return () => (listener = null);
    },
    setClockSource: (s) => sources.push(s),
    seek: vi.fn(),
    play: vi.fn(),
    pause: vi.fn(),
  };
  const decode = vi.fn(async () => {
    if (opts.decodeFails) throw new Error("decode gagal");
    return { durationSeconds: 10, sampleRate: 44100, channels: [new Float32Array(1000).fill(0.5)] };
  });
  const mgr = new AudioManager({
    files: {
      readBytes: async (p) => {
        reads.push(p);
        const k = files[p];
        if (k === "forbidden") throw new AudioFileError("forbidden", "izin ditolak");
        if (k === "boom") throw new AudioFileError("other", "rusak");
        if (!k) throw new AudioFileError("not-found", "tidak ada");
        return new Uint8Array(100);
      },
    },
    decode,
    loadMedia: async () => {
      const m = new FakeMedia();
      medias.push(m);
      return m;
    },
    controller,
    pickFile: async () => opts.pick ?? null,
    now: () => clock.t,
  });
  return { mgr, clock, reads, medias, sources, decode, emit: (c: number) => listener?.(null, c) };
}

const ref = (over: Partial<{ fileName: string; relativePath: string | null; absolutePath: string | null; offsetSeconds: number }> = {}) => ({
  fileName: "l.mp3",
  relativePath: null,
  absolutePath: "C:\\M\\l.mp3",
  offsetSeconds: 0,
  ...over,
});

beforeEach(() => {
  useEditor.getState().newShow();
  usePlayback.getState().set({ status: "stopped", count: 0, speed: 1 });
  useAudio.getState().set({ track: null, status: "none", error: null, resolvedPath: null, relinkPrompt: false });
});

describe("AudioManager resolusi", () => {
  it("Show.audio ada dan file ditemukan: ready, peaks terisi, ClockSource audio dipasang", async () => {
    const t = setup({ files: { "C:\\M\\l.mp3": "ok" } });
    useEditor.getState().patchShow({ audio: ref() });
    t.mgr.start();
    await settle();
    const a = useAudio.getState();
    expect(a.status).toBe("ready");
    expect(a.track?.peaks?.length).toBeGreaterThan(0);
    expect(a.track?.durationSeconds).toBe(10);
    expect(a.resolvedPath).toBe("C:\\M\\l.mp3");
    expect(t.sources.at(-1)).toBeInstanceOf(AudioClockSource);
    t.mgr.stop();
  });

  it("file hilang: status missing + prompt relink, tanpa crash, ClockSource tidak dipasang", async () => {
    const t = setup({ files: {} });
    useEditor.getState().patchShow({ audio: ref() });
    t.mgr.start();
    await settle();
    expect(useAudio.getState().status).toBe("missing");
    expect(useAudio.getState().relinkPrompt).toBe(true);
    expect(useAudio.getState().track).toBeNull();
    expect(t.sources).toHaveLength(0);
    t.mgr.dismissRelink();
    expect(useAudio.getState().relinkPrompt).toBe(false);
    t.mgr.stop();
  });

  it("izin baca ditolak: status error dengan pesan jelas dan prompt relink", async () => {
    const t = setup({ files: { "C:\\M\\l.mp3": "forbidden" } });
    useEditor.getState().patchShow({ audio: ref() });
    t.mgr.start();
    await settle();
    expect(useAudio.getState().status).toBe("error");
    expect(useAudio.getState().error).toContain("izin");
    expect(useAudio.getState().relinkPrompt).toBe(true);
    t.mgr.stop();
  });

  it("gagal decode: status error, tanpa prompt relink", async () => {
    const t = setup({ files: { "C:\\M\\l.mp3": "ok" }, decodeFails: true });
    useEditor.getState().patchShow({ audio: ref() });
    t.mgr.start();
    await settle();
    expect(useAudio.getState().status).toBe("error");
    expect(useAudio.getState().relinkPrompt).toBe(false);
    t.mgr.stop();
  });

  it("relink: pilih ulang file menulis Show.audio (offset dipertahankan) dan memuat", async () => {
    const t = setup({ files: { "C:\\Baru\\l.mp3": "ok" }, pick: "C:\\Baru\\l.mp3" });
    useEditor.getState().patchShow({ audio: ref({ offsetSeconds: 1.25 }) });
    t.mgr.start();
    await settle();
    expect(useAudio.getState().status).toBe("missing");
    expect(await t.mgr.relink()).toBeNull();
    await settle();
    expect(useEditor.getState().show.audio?.absolutePath).toBe("C:\\Baru\\l.mp3");
    expect(useEditor.getState().show.audio?.offsetSeconds).toBe(1.25);
    expect(useAudio.getState().status).toBe("ready");
    t.mgr.stop();
  });

  it("perubahan Show.audio memicu resolusi ulang; hapus audio mengembalikan clock default", async () => {
    const t = setup({ files: { "C:\\M\\l.mp3": "ok", "C:\\M\\b.mp3": "ok" } });
    useEditor.getState().patchShow({ audio: ref() });
    t.mgr.start();
    await settle();
    expect(t.reads).toEqual(["C:\\M\\l.mp3"]);
    useEditor.getState().patchShow({ audio: ref({ fileName: "b.mp3", absolutePath: "C:\\M\\b.mp3" }) });
    await settle();
    expect(t.reads).toEqual(["C:\\M\\l.mp3", "C:\\M\\b.mp3"]);
    expect(t.medias[0].disposed).toBe(true);
    useEditor.getState().patchShow({ audio: null });
    await settle();
    expect(useAudio.getState().status).toBe("none");
    expect(t.sources.at(-1)).toBe(performanceClock);
    t.mgr.stop();
  });

  it("hanya offset berubah: tanpa baca/decode ulang, ref track diperbarui", async () => {
    const t = setup({ files: { "C:\\M\\l.mp3": "ok" } });
    useEditor.getState().patchShow({ audio: ref() });
    t.mgr.start();
    await settle();
    expect(t.mgr.setOffset(2.5)).toBeNull();
    await settle();
    expect(t.reads).toHaveLength(1);
    expect(t.decode).toHaveBeenCalledTimes(1);
    expect(useAudio.getState().track?.ref.offsetSeconds).toBe(2.5);
    t.mgr.stop();
  });

  it("cache: memuat ulang file yang sama tidak decode lagi", async () => {
    const t = setup({ files: { "C:\\M\\l.mp3": "ok", "C:\\M\\b.mp3": "ok" } });
    useEditor.getState().patchShow({ audio: ref() });
    t.mgr.start();
    await settle();
    useEditor.getState().patchShow({ audio: ref({ fileName: "b.mp3", absolutePath: "C:\\M\\b.mp3" }) });
    await settle();
    useEditor.getState().patchShow({ audio: ref() });
    await settle();
    expect(t.decode).toHaveBeenCalledTimes(2);
    t.mgr.stop();
  });

  it(".drill dibuka dari lokasi baru: path relatif diresolusi terhadap lokasi itu", async () => {
    const t = setup({ files: { "C:\\Show2\\audio\\l.mp3": "ok" } });
    useEditor.getState().loadShow({ ...createEmptyShow(), audio: ref({ relativePath: "audio/l.mp3", absolutePath: "C:\\Lama\\audio\\l.mp3" }) }, "C:\\Show2\\a.drill");
    t.mgr.start();
    await settle();
    expect(t.reads).toEqual(["C:\\Show2\\audio\\l.mp3"]);
    expect(useAudio.getState().resolvedPath).toBe("C:\\Show2\\audio\\l.mp3");
    t.mgr.stop();
  });

  it("perubahan cepat: hasil lama yang basi dibuang", async () => {
    const t = setup({ files: { "C:\\M\\l.mp3": "ok", "C:\\M\\b.mp3": "ok" } });
    t.mgr.start();
    useEditor.getState().patchShow({ audio: ref() });
    useEditor.getState().patchShow({ audio: ref({ fileName: "b.mp3", absolutePath: "C:\\M\\b.mp3" }) });
    await settle();
    await settle();
    expect(useAudio.getState().resolvedPath).toBe("C:\\M\\b.mp3");
    expect(t.medias.filter((m) => !m.disposed)).toHaveLength(1);
    t.mgr.stop();
  });

  it("ganti/ubah audio diblokir saat playback aktif dengan pesan", async () => {
    const t = setup({ files: { "C:\\M\\l.mp3": "ok" }, pick: "C:\\M\\l.mp3" });
    usePlayback.getState().set({ status: "playing" });
    expect(await t.mgr.chooseAudio()).toContain("Stop");
    expect(t.mgr.setOffset(1)).toBeNull(); // tanpa audio: diam saja
  });
});

describe("AudioManager sinkron", () => {
  async function ready(offset = 0) {
    const t = setup({ files: { "C:\\M\\l.mp3": "ok" } });
    useEditor.getState().patchShow({ audio: ref({ offsetSeconds: offset }), tempo: 120 });
    t.mgr.start();
    await settle();
    return { ...t, media: t.medias[0] };
  }

  it("Putar: audio mulai di posisi benar (count 4 @120bpm = 2 s)", async () => {
    const t = await ready();
    usePlayback.getState().set({ status: "playing" });
    t.emit(4);
    expect(t.media.paused).toBe(false);
    expect(t.media.currentTime).toBeCloseTo(2);
    t.mgr.stop();
  });

  it("offset positif dan negatif menggeser posisi audio", async () => {
    let t = await ready(3);
    usePlayback.getState().set({ status: "playing" });
    t.emit(4);
    expect(t.media.currentTime).toBeCloseTo(5);
    t.mgr.stop();
    usePlayback.getState().set({ status: "stopped" }); // patchShow terkunci saat playback
    t = await ready(-2);
    usePlayback.getState().set({ status: "playing" });
    t.emit(2); // 1 s musik - 2 s offset = -1: belum waktunya
    expect(t.media.paused).toBe(true);
    t.emit(6); // 3 s - 2 = 1 s
    expect(t.media.paused).toBe(false);
    expect(t.media.currentTime).toBeCloseTo(1);
    t.mgr.stop();
  });

  it("seek saat playing menyusul (drift besar), jeda menghentikan audio dan posisi mengikuti scrub", async () => {
    const t = await ready();
    usePlayback.getState().set({ status: "playing" });
    t.emit(0);
    t.media.currentTime = 0.01;
    t.clock.t += 1; // lewat masa settle
    t.emit(8); // lompat ke 4 s
    expect(t.media.currentTime).toBeCloseTo(4);
    usePlayback.getState().set({ status: "paused" });
    t.emit(8);
    expect(t.media.paused).toBe(true);
    t.emit(2);
    expect(t.media.currentTime).toBeCloseTo(1);
    t.mgr.stop();
  });

  it("kecepatan: rate diteruskan; di luar 0.5-1.5 dibisukan", async () => {
    const t = await ready();
    usePlayback.getState().set({ status: "playing", speed: 0.75 });
    t.emit(0);
    expect(t.media.playbackRate).toBe(0.75);
    expect(t.media.muted).toBe(false);
    usePlayback.getState().set({ speed: 2 });
    t.emit(1);
    expect(t.media.playbackRate).toBe(2);
    expect(t.media.muted).toBe(true);
    t.mgr.stop();
  });

  it("Stop: audio berhenti", async () => {
    const t = await ready();
    usePlayback.getState().set({ status: "playing" });
    t.emit(1);
    usePlayback.getState().set({ status: "stopped", count: 0 });
    t.emit(0);
    expect(t.media.paused).toBe(true);
    t.mgr.stop();
  });

  it("tanpa audio siap: sync tidak crash", () => {
    const t = setup();
    expect(() => t.mgr.sync(3)).not.toThrow();
  });
});
