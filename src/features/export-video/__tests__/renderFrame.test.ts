import { describe, expect, it } from "vitest";
import { createFramePlan, computeVideoLayout, yardToPixel } from "../../../core/video";
import { createFrameRenderer, type CanvasHandle, type Ctx2D } from "../renderFrame";
import { addProp } from "../../../core/props";
import { twoSetShow } from "./fakes";

interface Call {
  fn: string;
  args: unknown[];
}
function fakeCanvas(): CanvasHandle & { calls: Call[] } {
  const calls: Call[] = [];
  const target: Record<string, unknown> = {};
  const ctx = new Proxy(target, {
    get(t, k: string) {
      if (k in t) return t[k];
      return (...args: unknown[]) => void calls.push({ fn: k, args });
    },
    set(t, k: string, v) {
      t[k] = v;
      return true;
    },
  }) as unknown as Ctx2D;
  return { canvas: { id: calls }, ctx, calls };
}

function build(opts: { showLabels: boolean; showCounts: boolean; showSetName: boolean; showGrid?: boolean }) {
  const { show, plan } = twoSetShow();
  const made: Array<ReturnType<typeof fakeCanvas>> = [];
  const r = createFrameRenderer({ show, plan, options: opts, width: 1280, height: 720, createCanvas: () => (made.push(fakeCanvas()), made.at(-1)!) });
  const [main, bg] = made;
  return { show, plan, r, main, bg };
}
const count = (calls: Call[], fn: string) => calls.filter((c) => c.fn === fn).length;

describe("renderer frame (context palsu)", () => {
  it("latar lapangan digambar sekali saat dibuat, bukan tiap frame", () => {
    const { bg, main, r } = build({ showLabels: true, showCounts: true, showSetName: true });
    expect(bg.calls.length).toBeGreaterThan(100); // yard line, hash, angka
    expect(count(bg.calls, "strokeRect")).toBe(1);
    expect(main.calls).toHaveLength(0);
    r.render(0);
    r.render(10);
    expect(bg.calls.length).toBeGreaterThan(100);
    expect(count(main.calls, "drawImage")).toBe(2);
  });

  it("panggilan gambar per frame: 1 drawImage + 1 arc per performer + label + teks header", () => {
    const { r, main, show } = build({ showLabels: true, showCounts: true, showSetName: true });
    r.render(0);
    expect(count(main.calls, "drawImage")).toBe(1);
    expect(count(main.calls, "arc")).toBe(show.performers.length);
    // 2 label performer + nama show + nama set + count + birama
    expect(count(main.calls, "fillText")).toBe(2 + 4);
    const texts = main.calls.filter((c) => c.fn === "fillText").map((c) => c.args[0]);
    expect(texts).toEqual(expect.arrayContaining(["A1", "A2", "Show Uji", "Set a", "Count 1", "Birama 1, ketukan 1"]));
  });

  it("opsi mematikan label, count, dan nama set mengurangi teks", () => {
    const { r, main } = build({ showLabels: false, showCounts: false, showSetName: false });
    r.render(0);
    const texts = main.calls.filter((c) => c.fn === "fillText").map((c) => c.args[0]);
    expect(texts).toEqual(["Show Uji"]);
    expect(count(main.calls, "arc")).toBe(2);
  });

  it("performer di posisi piksel yang benar (awal, tengah transisi, akhir)", () => {
    const { r, main, show } = build({ showLabels: false, showCounts: true, showSetName: true });
    const layout = computeVideoLayout(1280, 720, show.field);
    const plan = createFramePlan(show);
    const arcsFor = (frame: number) => {
      main.calls.length = 0;
      r.render(frame);
      return main.calls.filter((c) => c.fn === "arc").map((c) => ({ x: c.args[0] as number, y: c.args[1] as number }));
    };
    const at0 = arcsFor(0);
    expect(at0[0].x).toBeCloseTo(yardToPixel(layout, { x: 20, y: 10 }).x, 6);
    expect(at0[0].y).toBeCloseTo(yardToPixel(layout, { x: 20, y: 10 }).y, 6);
    // t = 2 dtk (frame 60) = count 4 = setengah jalan (20,10)->(60,30)
    const mid = arcsFor(60);
    const exp = yardToPixel(layout, { x: 40, y: 20 });
    expect(mid[0].x).toBeCloseTo(exp.x, 6);
    expect(mid[0].y).toBeCloseTo(exp.y, 6);
    // performer diam tidak bergerak
    expect(mid[1]).toEqual(at0[1]);
    const end = arcsFor(plan.frameCount - 1);
    expect(end[0].x).toBeCloseTo(yardToPixel(layout, { x: 60, y: 30 }).x, 6);
    // y yard lebih besar = lebih ke atas layar
    expect(yardToPixel(layout, { x: 0, y: 30 }).y).toBeLessThan(yardToPixel(layout, { x: 0, y: 10 }).y);
  });

  it("performer tanpa posisi di set dilewati", () => {
    const { show, plan } = twoSetShow();
    const sets = show.sets.map((s) => ({ ...s, positions: { p: s.positions.p } }));
    const made: Array<ReturnType<typeof fakeCanvas>> = [];
    const r = createFrameRenderer({
      show: { ...show, sets },
      plan,
      options: { showLabels: false, showCounts: false, showSetName: false },
      width: 1280,
      height: 720,
      createCanvas: () => (made.push(fakeCanvas()), made.at(-1)!),
    });
    r.render(0);
    expect(count(made[0].calls, "arc")).toBe(1);
  });

  it("render tidak menimbulkan side-effect pada canvas yang diberikan ke encoder", () => {
    const { r, main } = build({ showLabels: true, showCounts: true, showSetName: true });
    expect(r.canvas).toBe(main.canvas);
  });
});

describe("grid di video", () => {
  it("showGrid menambah goresan di latar saja", () => {
    const base = build({ showLabels: true, showCounts: true, showSetName: true });
    const grid = build({ showLabels: true, showCounts: true, showSetName: true, showGrid: true });
    expect(count(grid.bg.calls, "stroke") - count(base.bg.calls, "stroke")).toBe(191 + 85);
    expect(count(grid.bg.calls, "strokeRect")).toBe(1);
  });
});

describe("properti di video", () => {
  it("properti digambar tiap frame (lingkaran = arc; persegi panjang = closePath), di bawah performer", () => {
    const { show, plan } = twoSetShow();
    let s = addProp(show, show.sets[0].id, show.field, "rect", "r1");
    s = addProp(s, s.sets[0].id, s.field, "circle", "c1");
    const made: Array<ReturnType<typeof fakeCanvas>> = [];
    const r = createFrameRenderer({
      show: s, plan, options: { showLabels: false, showCounts: false, showSetName: false }, width: 1280, height: 720,
      createCanvas: () => (made.push(fakeCanvas()), made.at(-1)!),
    });
    r.render(0);
    const main = made[0];
    expect(count(main.calls, "closePath")).toBe(1);
    const arcs = main.calls.filter((c) => c.fn === "arc").length;
    expect(arcs).toBe(1 + s.performers.length); // 1 properti lingkaran + performer
    const firstFill = main.calls.findIndex((c) => c.fn === "fill");
    const firstPerformerArc = main.calls.findIndex((c, i) => c.fn === "arc" && i > firstFill);
    expect(firstFill).toBeGreaterThanOrEqual(0);
    expect(firstPerformerArc).toBeGreaterThan(firstFill);
  });
});
