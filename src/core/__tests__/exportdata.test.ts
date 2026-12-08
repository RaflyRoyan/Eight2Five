import { describe, expect, it } from "vitest";
import { presetField } from "../field";
import type { ExportOptions } from "../contracts";
import type { DrillSet, Performer, Point, Show } from "../model";
import { DEFAULT_VALIDATION } from "../model";
import {
  buildDotBook,
  buildExportPages,
  computeDirection,
  computeFieldLayout,
  computeStepsToFive,
  createExportPlan,
  dotBookRowsPerPage,
  ExportOptionsError,
  formatStepsToFive,
  validateExportOptions,
  yardToPage,
} from "../export-data";
import { addProp } from "../props";
import { toNotation } from "../notation";

const opts = (o: Partial<ExportOptions> = {}): ExportOptions => ({ kind: "dot-book", paper: "A4", showGhost: false, stepPrecision: 0.5, ...o });

function mkShow(sets: Array<{ dur?: number; pos: Record<string, Point> }>, ids = ["p1", "p2"], extra: Partial<Show> = {}): Show {
  const performers: Performer[] = ids.map((id) => ({ id, label: id.toUpperCase(), color: "#ff0000" }));
  let c = 0;
  const ds: DrillSet[] = sets.map((s, i) => {
    const d = s.dur ?? 8;
    const set = { id: `s${i}`, name: String(i + 1), startCount: c, durationCounts: d, positions: s.pos };
    c += d;
    return set;
  });
  return {
    name: "Test Show", tempo: 120, timeSignature: { beats: 4, unit: 4 }, tempoMap: [], rehearsalMarks: [], field: presetField("football"), props: [], groups: [],
    hashStandard: "college", performers, sets: ds, audio: null, validation: DEFAULT_VALIDATION, ...extra,
  };
}

describe("stepsToFive", () => {
  const a = { x: 50, y: 20 };
  it("5 yd dalam 8 count = 8 to 5", () => expect(formatStepsToFive(computeStepsToFive(a, { x: 55, y: 20 }, 8))).toBe("8 to 5"));
  it("5 yd dalam 4 count = 4 to 5", () => expect(formatStepsToFive(computeStepsToFive(a, { x: 55, y: 20 }, 4))).toBe("4 to 5"));
  it("hold = null", () => expect(computeStepsToFive(a, { ...a }, 8)).toBeNull());
  it("diagonal memakai jarak euklid, 1 desimal", () => {
    expect(computeStepsToFive({ x: 0, y: 0 }, { x: 3, y: 4 }, 8)).toBe(8);
    expect(computeStepsToFive({ x: 0, y: 0 }, { x: 5, y: 0 }, 7.5 * 1)).toBe(7.5);
  });
  it("durasi 0 = null", () => expect(computeStepsToFive(a, { x: 55, y: 20 }, 0)).toBeNull());
  it("dalam dot book: memakai durasi set ASAL, set pertama null", () => {
    const show = mkShow([
      { dur: 4, pos: { p1: { x: 50, y: 20 }, p2: { x: 50, y: 20 } } },
      { dur: 8, pos: { p1: { x: 55, y: 20 }, p2: { x: 50, y: 20 } } },
    ]);
    const rows = buildDotBook(show, opts());
    const p1 = rows.filter((r) => r.performerId === "p1");
    expect(p1[0].stepsToFive).toBeNull();
    expect(p1[1].stepsToFive).toBe(4);
    expect(rows.find((r) => r.performerId === "p2" && r.setIndex === 1)!.stepsToFive).toBeNull();
  });
});

describe("direction", () => {
  const o = { x: 50, y: 25 };
  const d = (dx: number, dy: number) => computeDirection(o, { x: o.x + dx, y: o.y + dy });
  it("8 arah mata angin", () => {
    expect(d(10, 0)).toBe("toward Side 2");
    expect(d(-10, 0)).toBe("toward Side 1");
    expect(d(0, 10)).toBe("back");
    expect(d(0, -10)).toBe("front");
    expect(d(10, 10)).toBe("toward Side 2, back");
    expect(d(-10, 10)).toBe("toward Side 1, back");
    expect(d(10, -10)).toBe("toward Side 2, front");
    expect(d(-10, -10)).toBe("toward Side 1, front");
  });
  it("sumbu minor < 25% diabaikan, tepat 25% ikut", () => {
    expect(d(10, 2)).toBe("toward Side 2");
    expect(d(10, 2.5)).toBe("toward Side 2, back");
    expect(d(1, -10)).toBe("front");
  });
  it("hold = null", () => expect(d(0, 0)).toBeNull());
});

describe("buildDotBook", () => {
  const show = mkShow([
    { pos: { p1: { x: 45, y: 20 }, p2: { x: 60, y: 30 } } },
    { pos: { p1: { x: 49, y: 20 }, p2: { x: 60, y: 30 } } },
    { pos: { p1: { x: 49, y: 30 }, p2: { x: 70, y: 30 } } },
  ]);
  it("notasi sama dengan toNotation (hash show, presisi opsi)", () => {
    const rows = buildDotBook(show, opts());
    expect(rows[0].notation).toEqual(toNotation({ x: 45, y: 20 }, "football", { hash: "college", stepPrecision: 0.5 }));
    expect(rows[0].notation.x).toBe("On 35 yard line (Side 1)");
    expect(rows[0].notation.y).toBe("On front hash");
  });
  it("urut performer lalu set; count 1-based", () => {
    const rows = buildDotBook(show, opts());
    expect(rows.map((r) => `${r.performerId}${r.setIndex}`)).toEqual(["p10", "p11", "p12", "p20", "p21", "p22"]);
    expect(rows.filter((r) => r.performerId === "p1").map((r) => r.startCount)).toEqual([1, 9, 17]);
    expect(rows[0].durationCounts).toBe(8);
  });
  it("filter performer", () => {
    const rows = buildDotBook(show, opts({ performerIds: ["p2"] }));
    expect(new Set(rows.map((r) => r.performerId))).toEqual(new Set(["p2"]));
    expect(rows).toHaveLength(3);
  });
  it("filter rentang set; N to 5 tetap memakai set sebelum rentang", () => {
    const rows = buildDotBook(show, opts({ setRange: [1, 1], performerIds: ["p1"] }));
    expect(rows).toHaveLength(1);
    expect(rows[0].setIndex).toBe(1);
    expect(rows[0].stepsToFive).toBe(10); // 4 yd / 8 count => 8*5/4
    expect(rows[0].direction).toBe("toward Side 2");
  });
  it("presisi 1 vs 0.5", () => {
    const s = mkShow([{ pos: { p1: { x: 50 + 0.625 * 2.5, y: 20 }, p2: { x: 0, y: 0 } } }]);
    // 2.5 step di kanan garis 50: 0.5 -> 2.5 steps, 1 -> 3 steps
    expect(buildDotBook(s, opts({ stepPrecision: 0.5, performerIds: ["p1"] }))[0].notation.x).toContain("2.5 steps");
    expect(buildDotBook(s, opts({ stepPrecision: 1, performerIds: ["p1"] }))[0].notation.x).toContain("3 steps");
  });
  it("hash standard dipakai", () => {
    const pos = { p1: { x: 50, y: 160 / 9 }, p2: { x: 0, y: 0 } };
    const hs = buildDotBook(mkShow([{ pos }], ["p1", "p2"], { hashStandard: "highschool" }), opts({ performerIds: ["p1"] }))[0];
    expect(hs.notation.y).toBe("On front hash");
    const col = buildDotBook(mkShow([{ pos }], ["p1", "p2"], { hashStandard: "college" }), opts({ performerIds: ["p1"] }))[0];
    expect(col.notation.y).not.toBe("On front hash");
  });
  it("performer tanpa posisi di set dilewati; arah null saat tak punya set sebelumnya", () => {
    const s = mkShow([{ pos: { p1: { x: 50, y: 20 } } }, { pos: { p1: { x: 50, y: 20 }, p2: { x: 60, y: 20 } } }]);
    const rows = buildDotBook(s, opts());
    expect(rows.filter((r) => r.performerId === "p2")).toHaveLength(1);
    expect(rows.find((r) => r.performerId === "p2")!.direction).toBeNull();
    expect(rows.find((r) => r.performerId === "p1" && r.setIndex === 1)!.direction).toBeNull();
  });
});

describe("validasi opsi", () => {
  const show = mkShow([{ pos: { p1: { x: 1, y: 1 } } }, { pos: { p1: { x: 2, y: 2 } } }]);
  it("valid", () => expect(validateExportOptions(show, opts({ setRange: [0, 1], performerIds: ["p1"] }))).toEqual([]));
  it("rentang di luar batas / terbalik / non-integer", () => {
    expect(validateExportOptions(show, opts({ setRange: [0, 2] }))).toHaveLength(1);
    expect(validateExportOptions(show, opts({ setRange: [-1, 1] }))).toHaveLength(1);
    expect(validateExportOptions(show, opts({ setRange: [1, 0] }))).toHaveLength(1);
    expect(validateExportOptions(show, opts({ setRange: [0.5, 1] }))).toHaveLength(1);
  });
  it("performer tak dikenal / kosong", () => {
    const e = validateExportOptions(show, opts({ performerIds: ["zzz"] }));
    expect(e[0]).toContain("zzz");
    expect(validateExportOptions(show, opts({ performerIds: [] }))).toHaveLength(1);
  });
  it("presisi/kertas/jenis salah", () => {
    expect(validateExportOptions(show, { ...opts(), stepPrecision: 2 as never })).toHaveLength(1);
    expect(validateExportOptions(show, { ...opts(), paper: "A3" as never })).toHaveLength(1);
    expect(validateExportOptions(show, { ...opts(), kind: "x" as never })).toHaveLength(1);
  });
  it("buildDotBook dan createExportPlan melempar ExportOptionsError", () => {
    expect(() => buildDotBook(show, opts({ setRange: [0, 9] }))).toThrow(ExportOptionsError);
    expect(() => createExportPlan(show, opts({ performerIds: ["nope"] }))).toThrow(/nope/);
  });
});

describe("model halaman drill chart", () => {
  const show = mkShow(
    [
      { pos: { p1: { x: 20, y: 10 }, p2: { x: 60, y: 30 } } },
      { pos: { p1: { x: 30, y: 10 }, p2: { x: 60, y: 30 } } },
      { pos: { p1: { x: 30, y: 20 } } }, // p2 tak ada di set 3
    ],
    ["p1", "p2"],
  );
  const count = (page: { items: { tag?: string }[] }, tag: string) => page.items.filter((i) => i.tag === tag).length;

  it("jumlah halaman = set dalam rentang; titik = performer pada set", () => {
    const all = buildExportPages(show, opts({ kind: "drill-chart" }));
    expect(all).toHaveLength(3);
    expect(all.map((p) => count(p, "performer"))).toEqual([2, 2, 1]);
    const sub = buildExportPages(show, opts({ kind: "drill-chart", setRange: [1, 2] }));
    expect(sub).toHaveLength(2);
    expect(sub[0].meta?.setIndex).toBe(1);
    const one = buildExportPages(show, opts({ kind: "drill-chart", performerIds: ["p2"] }));
    expect(one.map((p) => count(p, "performer"))).toEqual([1, 1, 0]);
  });
  it("header memuat nama show, set, dan count 1-based", () => {
    const p = buildExportPages(show, opts({ kind: "drill-chart" }))[1];
    const texts = p.items.filter((i) => i.kind === "text").map((i) => (i as { text: string }).text);
    expect(texts).toContain("Test Show");
    expect(texts.some((t) => t.includes("Set 2") && t.includes("Count 9-16"))).toBe(true);
    expect(texts).toContain("Halaman 2 / 3");
  });
  it("pemetaan yard -> halaman di sudut dan tengah", () => {
    const l = computeFieldLayout("A4", "football");
    const bl = yardToPage(l, { x: 0, y: 0 });
    const tr = yardToPage(l, { x: 120, y: 160 / 3 });
    const mid = yardToPage(l, { x: 60, y: 80 / 3 });
    expect(bl.x).toBeCloseTo(l.originX);
    expect(bl.y).toBeCloseTo(l.originY + l.fieldH * l.scale);
    expect(tr.x).toBeCloseTo(l.originX + 120 * l.scale);
    expect(tr.y).toBeCloseTo(l.originY);
    expect(mid.x).toBeCloseTo(l.pageW / 2);
    expect(mid.y).toBeLessThan(bl.y);
    expect(mid.y).toBeGreaterThan(tr.y);
    // lapangan di dalam halaman
    expect(l.originX).toBeGreaterThanOrEqual(0);
    expect(l.originX + 120 * l.scale).toBeLessThanOrEqual(l.pageW);
    expect(bl.y).toBeLessThanOrEqual(l.pageH);
    expect(tr.y).toBeGreaterThanOrEqual(0);
    // titik performer berada di posisi pemetaan
    const page = buildExportPages(show, opts({ kind: "drill-chart", paper: "A4" }))[0];
    const dot = page.items.filter((i) => i.tag === "performer")[0] as { cx: number; cy: number };
    const exp = yardToPage(l, { x: 20, y: 10 });
    expect(dot.cx).toBeCloseTo(exp.x);
    expect(dot.cy).toBeCloseTo(exp.y);
  });
  it("Letter dan A4 beda ukuran halaman", () => {
    const a = buildExportPages(show, opts({ kind: "drill-chart", paper: "A4" }))[0];
    const b = buildExportPages(show, opts({ kind: "drill-chart", paper: "Letter" }))[0];
    expect(a.width).toBeCloseTo(841.89);
    expect(b.width).toBe(792);
    expect(b.height).toBe(612);
  });
  it("garis yard tiap 5 yd (21 garis) dan angka", () => {
    const p = buildExportPages(show, opts({ kind: "drill-chart" }))[0];
    expect(count(p, "yardline")).toBe(21);
    expect(count(p, "yardnumber")).toBe(18); // 9 garis angka x 2 sisi
    expect(count(p, "hash")).toBe(202);
  });
  it("ghost hanya bila diminta dan bukan di set pertama", () => {
    const off = buildExportPages(show, opts({ kind: "drill-chart", showGhost: false }));
    expect(off.every((p) => count(p, "ghost") === 0)).toBe(true);
    const on = buildExportPages(show, opts({ kind: "drill-chart", showGhost: true }));
    expect(count(on[0], "ghost")).toBe(0);
    expect(count(on[1], "ghost")).toBe(2);
    expect(count(on[2], "ghost")).toBe(2);
    expect(count(on[1], "ghost-path")).toBe(1); // hanya p1 yang bergerak
  });
  it("ghost memakai set sebelum rentang", () => {
    const on = buildExportPages(show, opts({ kind: "drill-chart", showGhost: true, setRange: [1, 1] }));
    expect(count(on[0], "ghost")).toBe(2);
  });
});

describe("dot book & binder", () => {
  it("paginasi 200 performer x 20 set tidak menghilangkan baris", () => {
    const ids = Array.from({ length: 200 }, (_, i) => `p${i}`);
    const sets = Array.from({ length: 20 }, (_, s) => ({ pos: Object.fromEntries(ids.map((id, i) => [id, { x: 10 + (i % 100), y: 5 + s }])) }));
    const show = mkShow(sets, ids);
    const o = opts({ kind: "dot-book" });
    const plan = createExportPlan(show, o);
    const per = dotBookRowsPerPage("A4");
    expect(per).toBeGreaterThan(5);
    expect(plan.pageCount).toBe(200 * Math.ceil(20 / per));
    let rows = 0;
    const seen = new Set<string>();
    for (let i = 0; i < plan.pageCount; i++) {
      const pg = plan.getPage(i);
      const sets = pg.items.filter((x) => x.tag === "cell-set");
      expect(sets.length).toBeLessThanOrEqual(per);
      rows += sets.length;
      for (const it of pg.items) if (it.kind === "text" && it.y > pg.height) throw new Error("teks di luar halaman");
      seen.add(pg.meta!.performerId!);
    }
    expect(rows).toBe(4000);
    expect(seen.size).toBe(200);
  });
  it("performer dengan baris > kapasitas halaman -> beberapa halaman", () => {
    const per = dotBookRowsPerPage("Letter");
    const n = per * 2 + 3;
    const sets = Array.from({ length: n }, (_, s) => ({ pos: { p1: { x: 10 + s, y: 10 } } }));
    const pages = buildExportPages(mkShow(sets, ["p1"]), opts({ paper: "Letter" }));
    expect(pages).toHaveLength(3);
    expect(pages.reduce((a, p) => a + p.items.filter((i) => i.tag === "cell-set").length, 0)).toBe(n);
  });
  it("baris memuat N to 5 dan arah", () => {
    const show = mkShow([{ pos: { p1: { x: 50, y: 20 } } }, { pos: { p1: { x: 55, y: 20 } } }], ["p1"]);
    const texts = buildExportPages(show, opts())[0].items.filter((i) => i.kind === "text").map((i) => (i as { text: string }).text);
    expect(texts).toContain("8 to 5");
    expect(texts).toContain("toward Side 2");
  });
  it("binder = semua drill chart lalu dot book", () => {
    const show = mkShow([{ pos: { p1: { x: 1, y: 1 }, p2: { x: 2, y: 2 } } }, { pos: { p1: { x: 3, y: 1 }, p2: { x: 2, y: 2 } } }]);
    const pages = buildExportPages(show, opts({ kind: "binder" }));
    expect(pages.map((p) => p.kind)).toEqual(["drill-chart", "drill-chart", "dot-book", "dot-book"]);
  });
  it("show kosong / tanpa performer -> satu halaman notice, tidak crash", () => {
    for (const kind of ["drill-chart", "dot-book", "binder"] as const) {
      const empty = mkShow([], []);
      expect(buildExportPages(empty, opts({ kind }))).toHaveLength(1);
      const noPerf = mkShow([{ pos: {} }], []);
      const pages = buildExportPages(noPerf, opts({ kind }));
      expect(pages.length).toBeGreaterThanOrEqual(1);
    }
    expect(buildExportPages(mkShow([], []), opts())[0].kind).toBe("notice");
  });
});

describe("grid di drill chart", () => {
  const show = mkShow([{ pos: { p1: { x: 20, y: 10 }, p2: { x: 30, y: 12 } } }]);
  const gridCount = (o: Partial<ExportOptions>) => createExportPlan(show, opts({ kind: "drill-chart", ...o })).getPage(0).items.filter((x) => x.tag === "grid").length;
  it("default tanpa grid; showGrid menambah garis (191 vertikal + 85 horizontal)", () => {
    expect(gridCount({})).toBe(0);
    expect(gridCount({ showGrid: false })).toBe(0);
    expect(gridCount({ showGrid: true })).toBe(191 + 85);
  });
  it("grid digambar sebelum garis yard (di bawahnya)", () => {
    const items = createExportPlan(show, opts({ kind: "drill-chart", showGrid: true })).getPage(0).items;
    expect(items.findIndex((x) => x.tag === "grid")).toBeLessThan(items.findIndex((x) => x.tag === "yardline"));
  });
});

describe("properti di drill chart", () => {
  const base = mkShow([{ pos: { p1: { x: 20, y: 10 } } }, { pos: { p1: { x: 30, y: 12 } } }]);
  const withProps = (): Show => {
    let s = addProp(base, base.sets[0].id, "football", "rect", "r1");
    s = addProp(s, s.sets[1].id, "football", "circle", "c1");
    return s;
  };
  const items = (s: Show, i: number) => createExportPlan(s, opts({ kind: "drill-chart" })).getPage(i).items;
  it("hanya properti yang ditaruh di set itu; rect = polygon 4 titik, lingkaran = circle", () => {
    const s = withProps();
    const p0 = items(s, 0).filter((x) => x.tag === "prop");
    const p1 = items(s, 1).filter((x) => x.tag === "prop");
    expect(p0.map((x) => x.kind)).toEqual(["polygon"]); // c1 baru muncul di set 2
    expect(p1.map((x) => x.kind).sort()).toEqual(["circle", "polygon"]);
    expect(p0[0].kind === "polygon" && p0[0].points).toHaveLength(4);
  });
  it("show tanpa properti: tidak ada item properti", () => {
    expect(items(base, 0).some((x) => x.tag === "prop" || x.tag === "prop-label")).toBe(false);
  });
});
