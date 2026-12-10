import { describe, expect, it } from "vitest";
import { addGroup, addPerformer, addProp, assignGroup, createEmptyShow, updatePerformer } from "../../index";
import { createTempoMap } from "../../tempo";
import { positionAt } from "../../playback";
import { propsAt } from "../../props";
import { buildViewerData, buildViewerHtml, safeJsonForScript } from "../html";
import { VIEWER_PURE_JS } from "../runtimePure";
import { VIEWER_UI_JS } from "../runtimeUi";
import type { Show } from "../../model";

const pure = new Function(VIEWER_PURE_JS + "; return { ddSorted: ddSorted, ddPositionsAt: ddPositionsAt, ddPropsAt: ddPropsAt, ddEnd: ddEnd, ddTempo: ddTempo };")() as {
  ddSorted: (d: unknown) => unknown[];
  ddPositionsAt: (s: unknown[], c: number) => Record<string, number[]>;
  ddPropsAt: (s: unknown[], c: number) => Record<string, number[]>;
  ddEnd: (s: unknown[]) => number;
  ddTempo: (d: unknown) => { countToSeconds(c: number): number; secondsToCount(s: number): number; barBeat(c: number): { bar: number; beat: number; frac: number } };
};

function demo(): Show {
  let s = createEmptyShow("Demo </script><b>x</b>");
  for (let i = 0; i < 6; i++) s = addPerformer(s, "set-1", { x: 20 + i * 2, y: 15 + (i % 2) }, `p${i}`);
  s = addGroup(s, "Brass", "g1");
  s = assignGroup(updatePerformer(s, "p0", { name: "Budi", instrument: "Tuba" }), ["p0", "p1"], "g1");
  s = addProp(s, "set-1", s.field, "rect", "prop1");
  const mk = (id: string, start: number, dur: number, dx: number, notes?: string) => ({
    id, name: id, startCount: start, durationCounts: dur,
    positions: Object.fromEntries(s.performers.filter((p) => p.id !== "p5" || id !== "s2").map((p, i) => [p.id, { x: 20 + i * 2 + dx, y: 15 + dx / 2 }])),
    propPlacements: { prop1: { x: 60 + dx, y: 26, rotation: dx * 3 } },
    ...(notes ? { notes } : {}),
  });
  return {
    ...s,
    tempo: 100,
    tempoMap: [{ count: 12, bpm: 140 }, { count: 20, bpm: 90, timeSignature: { beats: 3, unit: 4 } }, { count: 20, bpm: 95 }],
    sets: [mk("s1", 0, 8, 0), mk("s2", 8, 16, 10, "catatan <i>uji</i>"), mk("s3", 24, 4, 25)],
  };
}

describe("runtime viewer == inti", () => {
  const show = demo();
  const data = buildViewerData(show) as { sets: unknown[] };
  const D = JSON.parse(safeJsonForScript(data));
  const S = pure.ddSorted(D);

  it("posisi performer sama dengan positionAt di banyak count", () => {
    for (const c of [-3, 0, 0.5, 4, 8, 8.001, 13.37, 24, 26.2, 28, 99, NaN]) {
      const a = positionAt(show, c);
      const b = pure.ddPositionsAt(S, c);
      expect(Object.keys(b).sort()).toEqual(Object.keys(a).sort());
      for (const id of Object.keys(a)) {
        expect(b[id][0]).toBeCloseTo(a[id].x, 2);
        expect(b[id][1]).toBeCloseTo(a[id].y, 2);
      }
    }
  });

  it("properti (x, y, rotasi) sama dengan propsAt", () => {
    for (const c of [0, 3, 8, 15, 24, 27, 50]) {
      const a = propsAt(show, c);
      const b = pure.ddPropsAt(S, c);
      expect(Object.keys(b)).toEqual(Object.keys(a));
      for (const id of Object.keys(a)) {
        expect(b[id][0]).toBeCloseTo(a[id].x, 2);
        expect(b[id][1]).toBeCloseTo(a[id].y, 2);
        expect(b[id][2]).toBeCloseTo(a[id].rotation, 2);
      }
    }
  });

  it("tempo: count <-> detik dan birama/ketukan sama dengan createTempoMap", () => {
    const grid = createTempoMap(show);
    const t = pure.ddTempo(D);
    for (const c of [0, 1, 3.5, 11.999, 12, 14, 19.5, 20, 22, 26.25, 40]) {
      expect(t.countToSeconds(c)).toBeCloseTo(grid.countToSeconds(c), 6);
      const bb = grid.barBeatAt(c);
      const mine = t.barBeat(c);
      expect(mine.bar).toBe(bb.bar);
      expect(mine.beat).toBe(bb.beat);
      expect(mine.frac).toBeCloseTo(bb.fraction, 6);
    }
    for (const sec of [0, 1, 5, 9.9, 15, 30]) expect(t.secondsToCount(sec)).toBeCloseTo(grid.secondsToCount(sec), 6);
    expect(pure.ddEnd(S)).toBe(28);
  });
});

describe("buildViewerHtml", () => {
  const show = demo();
  const html = buildViewerHtml(show);

  it("JSON di dalam script tidak bisa memutus tag", () => {
    expect(safeJsonForScript({ a: "</script><!--" })).not.toContain("<");
    const m = html.match(/<script id="dd-data" type="application\/json">([\s\S]*?)<\/script>/);
    expect(m).not.toBeNull();
    const parsed = JSON.parse(m![1]);
    expect(parsed.name).toBe("Demo </script><b>x</b>");
    expect(parsed.sets[1].notes).toBe("catatan <i>uji</i>");
    expect(html.match(/<\/script>/g)).toHaveLength(2);
  });

  it("judul di-escape dan dokumen mandiri (tanpa sumber eksternal)", () => {
    expect(html).toContain("<title>Demo &lt;/script&gt;&lt;b&gt;x&lt;/b&gt; - Drill Viewer</title>");
    expect(html).not.toMatch(/(src|href)=["']https?:/);
    expect(html).not.toMatch(/\bfetch\(|XMLHttpRequest|import\(/);
  });

  it("data: grup, performer, properti, latar lapangan, audio opsional", () => {
    const d = buildViewerData(show, { audio: { dataUrl: "data:audio/mpeg;base64,AAAA", offsetSeconds: 0.5 } }) as Record<string, unknown>;
    expect((d.performers as unknown[]).length).toBe(6);
    expect((d.groups as unknown[]).length).toBe(1);
    expect((d.props as unknown[]).length).toBe(1);
    expect((d.bg as { items: unknown[] }).items.length).toBeGreaterThan(50);
    expect(d.audio).toEqual({ src: "data:audio/mpeg;base64,AAAA", offset: 0.5 });
    expect((buildViewerData(show) as Record<string, unknown>).audio).toBeUndefined();
  });

  it("grid hanya jika diminta", () => {
    const withGrid = (buildViewerData(show, { showGrid: true }) as { bg: { items: Array<{ tag?: string }> } }).bg.items.filter((i) => i.tag === "grid").length;
    const without = (buildViewerData(show, { showGrid: false }) as { bg: { items: Array<{ tag?: string }> } }).bg.items.filter((i) => i.tag === "grid").length;
    expect(withGrid).toBeGreaterThan(0);
    expect(without).toBe(0);
  });
});

/** Elemen DOM palsu secukupnya untuk menjalankan runtime UI tanpa browser. */
function fakeEnv(show: Show) {
  const calls: Record<string, number> = {};
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (t, k: string) => (k in t ? t[k] : (...a: unknown[]) => { calls[k] = (calls[k] ?? 0) + 1; void a; }),
    set: (t, k: string, v) => { t[k] = v; return true; },
  });
  const mk = (id: string): Record<string, unknown> => {
    const el: Record<string, unknown> = {
      id, value: id === "speed" ? "1" : "", checked: id === "labels", textContent: "", style: {}, className: "", children: [] as unknown[], width: 0, height: 0, max: "", type: id === "search" ? "search" : "",
      parentNode: { getBoundingClientRect: () => ({ width: 800, height: 500, left: 0, top: 0 }) },
      getContext: () => ctx, getBoundingClientRect: () => ({ width: 800, height: 500, left: 0, top: 0 }),
      appendChild(c: unknown) { (el.children as unknown[]).push(c); }, addEventListener: (ev: string, fn: unknown) => { listeners[`${id}:${ev}`] = fn; },
    };
    return el;
  };
  const listeners: Record<string, unknown> = {};
  const els: Record<string, Record<string, unknown>> = {};
  for (const id of ["cv", "play", "seek", "speed", "info", "notes", "sets", "search", "labels", "loop", "sel", "prev", "next"]) els[id] = mk(id);
  els["dd-data"] = { ...mk("dd-data"), textContent: safeJsonForScript(buildViewerData(show)) };
  let rafCb: ((t: number) => void) | null = null;
  const doc = { getElementById: (id: string) => els[id], createElement: () => mk("btn"), addEventListener: (ev: string, fn: unknown) => { listeners[`doc:${ev}`] = fn; } };
  const win = { devicePixelRatio: 1, addEventListener: () => {} };
  let now = 0;
  const perf = { now: () => now };
  const raf = (cb: (t: number) => void) => { rafCb = cb; return 1; };
  const run = new Function("document", "window", "performance", "requestAnimationFrame", "Audio", VIEWER_PURE_JS + VIEWER_UI_JS);
  run(doc, win, perf, raf, function () {});
  return { els, listeners, calls, tick: (ms: number) => { now += ms; const cb = rafCb; rafCb = null; cb?.(now); } };
}

describe("runtime UI (DOM palsu)", () => {
  it("inisialisasi, putar, jeda, seek, dan tombol set berjalan tanpa error", () => {
    const env = fakeEnv(demo());
    expect(String(env.els.info.textContent)).toContain("Count 1 / 28");
    expect((env.els.sets.children as unknown[]).length).toBe(3);
    expect(Number(env.els.seek.max)).toBeGreaterThan(0);
    (env.els.play.onclick as () => void)();
    expect(env.els.play.textContent).toBe("Jeda");
    for (let i = 0; i < 20; i++) env.tick(100);
    expect(String(env.els.info.textContent)).not.toContain("Count 1 /");
    (env.els.play.onclick as () => void)();
    expect(env.els.play.textContent).toBe("Putar");
    env.els.seek.value = "0";
    (env.els.seek.oninput as () => void)();
    env.tick(16);
    expect(String(env.els.info.textContent)).toContain("Count 1 / 28");
    ((env.els.sets.children as Array<{ onclick: () => void }>)[2]).onclick();
    env.tick(16);
    expect(String(env.els.info.textContent)).toContain("s3");
    expect((env.els.notes.style as Record<string, unknown>).display).toBeDefined();
    expect(env.calls.fill ?? 0).toBeGreaterThan(0);
  });

  it("memutar sampai akhir lalu berhenti sendiri", () => {
    const env = fakeEnv(demo());
    (env.els.play.onclick as () => void)();
    for (let i = 0; i < 200; i++) env.tick(250);
    expect(env.els.play.textContent).toBe("Putar");
    expect(String(env.els.info.textContent)).toContain("Count 28 / 28");
  });

  it("sintaks runtime valid sebagai satu skrip", () => {
    expect(() => new Function(VIEWER_PURE_JS + VIEWER_UI_JS)).not.toThrow();
  });
});

describe("bentuk performer di viewer", () => {
  it("ddOutline sama dengan performerOutline inti", async () => {
    const { performerOutline, PERFORMER_SHAPES } = await import("../../performerShape");
    const fn = new Function(VIEWER_PURE_JS + "; return ddOutline;")() as (s: string, r: number) => number[][];
    for (const sh of PERFORMER_SHAPES) {
      const core = performerOutline(sh, 7).map((p) => [p.x, p.y]);
      const js = fn(sh, 7);
      expect(js).toHaveLength(core.length);
      js.forEach((p, i) => {
        expect(p[0]).toBeCloseTo(core[i][0]);
        expect(p[1]).toBeCloseTo(core[i][1]);
      });
    }
  });
  it("data viewer membawa bentuk per performer", () => {
    let s = demo();
    s = { ...s, groups: s.groups.map((g) => ({ ...g, shape: "square" as const })) };
    const data = buildViewerData(s) as { performers: Array<{ id: string; shape: string }> };
    expect(data.performers.find((p) => p.id === "p0")!.shape).toBe("square");
    expect(data.performers.find((p) => p.id === "p5")!.shape).toBe("circle");
  });
});
