import { beforeEach, describe, expect, it } from "vitest";
import { AUDIO_SAMPLE_RATE, defaultVideoOptions, VideoExportError, type VideoJobOptions } from "../../../core/video";
import type { Show } from "../../../core/model";
import { useExport } from "../../../store/slots/export";
import type { VideoSupportReport } from "../probe";
import { defaultVideoName, requestCancelVideoExport, requireSupport, runVideoExport, type RunDeps } from "../runExport";
import { makeFakes, newLog, twoSetShow, type FakeOpts } from "./fakes";

const SUPPORTED: VideoSupportReport = {
  webCodecs: true,
  video: { "720p": { supported: true, codec: "avc1.64001f" }, "1080p": { supported: true, codec: "avc1.640028" } },
  audio: { aac: true },
};

interface Spy {
  written: Array<{ path: string; n: number }>;
  dialogs: string[];
  log: ReturnType<typeof newLog>;
}

function setup(over: Partial<RunDeps> = {}, fake: FakeOpts = {}) {
  const spy: Spy = { written: [], dialogs: [], log: newLog() };
  const deps: RunDeps = {
    probe: async () => SUPPORTED,
    pickSavePath: async (n) => {
      spy.dialogs.push(n);
      return "C:/out/video.mp4";
    },
    writeFile: async (path, bytes) => void spy.written.push({ path, n: bytes.byteLength }),
    loadAudio: async () => ({ sampleRate: AUDIO_SAMPLE_RATE, channels: [new Float32Array(AUDIO_SAMPLE_RATE)] }),
    createPipelineDeps: (parts) => {
      const f = makeFakes(spy.log, fake);
      return { ...f.deps, ...parts, createRenderer: f.deps.createRenderer };
    },
    now: () => 0,
    ...over,
  };
  return { spy, deps };
}

const opts = (show: Show, p: Partial<VideoJobOptions> = {}): VideoJobOptions => ({ ...defaultVideoOptions(show), ...p });
const withAudio = (show: Show): Show => ({ ...show, audio: { fileName: "m.mp3", relativePath: null, absolutePath: "C:/m.mp3", offsetSeconds: 0 } });

beforeEach(() => useExport.setState({ running: null, progress: 0, etaSeconds: null, error: null, cancelRequested: false }));

describe("runVideoExport", () => {
  it("sukses: dialog -> encode -> tulis sekali, state dibersihkan", async () => {
    const { show } = twoSetShow();
    const { spy, deps } = setup();
    const r = await runVideoExport(show, opts(show), deps);
    expect(r).toMatchObject({ status: "saved", path: "C:/out/video.mp4", frames: 241, withAudio: false });
    expect(spy.dialogs).toEqual(["Show Uji.mp4"]);
    expect(spy.written).toEqual([{ path: "C:/out/video.mp4", n: 8 }]);
    expect(spy.log.finalized).toBe(1);
    expect(useExport.getState()).toMatchObject({ running: null, cancelRequested: false, error: null });
  });

  it("dengan audio: audio dimuat dan dikodekan", async () => {
    const show = withAudio(twoSetShow().show);
    const { spy, deps } = setup();
    const r = await runVideoExport(show, opts(show), deps);
    expect(r).toMatchObject({ status: "saved", withAudio: true });
    expect(spy.log.audioIn.length).toBeGreaterThan(0);
  });

  it("includeAudio=false: audio tidak dimuat", async () => {
    const show = withAudio(twoSetShow().show);
    let loaded = 0;
    const { spy, deps } = setup({ loadAudio: async () => void loaded++ as never });
    await runVideoExport(show, opts(show, { includeAudio: false }), deps);
    expect(loaded).toBe(0);
    expect(spy.log.audioIn).toHaveLength(0);
  });

  it("dialog simpan dibatalkan: cancelled, tidak ada encode/tulis", async () => {
    const { show } = twoSetShow();
    const { spy, deps } = setup({ pickSavePath: async () => null });
    expect(await runVideoExport(show, opts(show), deps)).toEqual({ status: "cancelled" });
    expect(spy.log.renders).toHaveLength(0);
    expect(spy.written).toHaveLength(0);
  });

  it("batal di tengah: cancelled, encoder ditutup, TIDAK ada tulis", async () => {
    const { show } = twoSetShow();
    const { spy, deps } = setup({}, { cancelAfterRenders: 20 });
    // permintaan batal lewat store (seperti tombol), dipicu fake isCancelled? pakai store langsung:
    const orig = deps.createPipelineDeps;
    deps.createPipelineDeps = (parts) => {
      const d = orig(parts);
      const render = d.createRenderer;
      d.createRenderer = (w, h) => {
        const r = render(w, h);
        const inner = r.render.bind(r);
        r.render = (i) => {
          inner(i);
          if (i === 20) requestCancelVideoExport();
        };
        return r;
      };
      return d;
    };
    const res = await runVideoExport(show, opts(show), deps);
    expect(res).toEqual({ status: "cancelled" });
    expect(spy.written).toHaveLength(0);
    expect(spy.log.closed.video).toBe(1);
    expect(spy.log.finalized).toBe(0);
    expect(useExport.getState().error).toBeNull();
    expect(useExport.getState().running).toBeNull();
  });

  it("show kosong: error empty-show tanpa dialog", async () => {
    const { show } = twoSetShow();
    const empty = { ...show, sets: [] };
    const { spy, deps } = setup();
    const r = await runVideoExport(empty, opts(empty), deps);
    expect(r).toMatchObject({ status: "error", code: "empty-show" });
    expect(spy.dialogs).toHaveLength(0);
    expect(useExport.getState().error).toMatch(/kosong/i);
  });

  it("WebCodecs tidak ada / codec tidak didukung: error jelas, tanpa dialog", async () => {
    const { show } = twoSetShow();
    let s = setup({ probe: async () => ({ ...SUPPORTED, webCodecs: false }) });
    expect(await runVideoExport(show, opts(show), s.deps)).toMatchObject({ status: "error", code: "webcodecs-unsupported" });
    expect(s.spy.dialogs).toHaveLength(0);
    s = setup({ probe: async () => ({ ...SUPPORTED, video: { ...SUPPORTED.video, "1080p": { supported: false, codec: null } } }) });
    const r = await runVideoExport(show, opts(show, { resolution: "1080p" }), s.deps);
    expect(r).toMatchObject({ status: "error", code: "codec-unsupported" });
    expect((r as { message: string }).message).toContain("1080p");
  });

  it("AAC tidak didukung: error audio, boleh coba tanpa audio", async () => {
    const show = withAudio(twoSetShow().show);
    const { deps } = setup({ probe: async () => ({ ...SUPPORTED, audio: { aac: false } }) });
    const r = await runVideoExport(show, opts(show), deps);
    expect(r).toMatchObject({ status: "error", code: "audio-codec-unsupported", canRetryWithoutAudio: true });
    const again = await runVideoExport(show, opts(show, { includeAudio: false }), deps);
    expect(again.status).toBe("saved");
  });

  it("audio hilang: error audio-missing, tanpa tulis, bisa coba tanpa audio", async () => {
    const show = withAudio(twoSetShow().show);
    const { spy, deps } = setup({
      loadAudio: async () => {
        throw new VideoExportError("audio-missing", "File audio tidak ditemukan");
      },
    });
    const r = await runVideoExport(show, opts(show), deps);
    expect(r).toMatchObject({ status: "error", code: "audio-missing", canRetryWithoutAudio: true });
    expect(spy.written).toHaveLength(0);
    expect(spy.log.renders).toHaveLength(0);
    expect(useExport.getState().running).toBeNull();
  });

  it("tulis gagal (disk penuh): error write-disk-full, state bersih", async () => {
    const { show } = twoSetShow();
    const { deps } = setup({
      writeFile: async () => {
        throw new Error("os error 112");
      },
    });
    const r = await runVideoExport(show, opts(show), deps);
    expect(r).toMatchObject({ status: "error", code: "write-disk-full" });
    expect(useExport.getState()).toMatchObject({ running: null, error: expect.stringContaining("Disk penuh") });
  });

  it("tulis gagal (izin)", async () => {
    const { show } = twoSetShow();
    const { deps } = setup({
      writeFile: async () => {
        throw "forbidden path: C:/out/video.mp4";
      },
    });
    expect(await runVideoExport(show, opts(show), deps)).toMatchObject({ code: "write-forbidden" });
  });

  it("encoder gagal di tengah: error encoder-failed, tanpa tulis", async () => {
    const { show } = twoSetShow();
    const { spy, deps } = setup({}, { videoEncodeThrowsAt: 5 });
    expect(await runVideoExport(show, opts(show), deps)).toMatchObject({ status: "error", code: "encoder-failed" });
    expect(spy.written).toHaveLength(0);
    expect(spy.log.closed.video).toBe(1);
  });

  it("export lain berjalan: ditolak tanpa mengganggu state", async () => {
    const { show } = twoSetShow();
    useExport.setState({ running: "pdf" });
    const { deps } = setup();
    expect(await runVideoExport(show, opts(show), deps)).toMatchObject({ status: "error" });
    expect(useExport.getState().running).toBe("pdf");
  });
});

describe("requireSupport & nama", () => {
  it("memilih codec per resolusi", () => {
    expect(requireSupport(SUPPORTED, "720p", false)).toBe("avc1.64001f");
    expect(requireSupport(SUPPORTED, "1080p", true)).toBe("avc1.640028");
  });
  it("nama default aman untuk Windows", () => {
    const { show } = twoSetShow();
    expect(defaultVideoName({ ...show, name: 'A/B: "C"?' })).toBe("A_B_ _C__.mp4");
  });
});
