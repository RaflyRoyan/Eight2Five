import { describe, expect, it } from "vitest";
import { addPerformer, addSketchTo, createEmptyShow, fillSketch, makeSketch, parseShow, removeSketchFrom, serializeShow, sketchOutline } from "../index";
import { dist } from "../shapes";

describe("sketsa", () => {
  it("makeSketch menolak sketsa tanpa panjang", () => {
    expect(makeSketch("line", [{ x: 1, y: 1 }, { x: 1, y: 1 }], "a")).toBeNull();
    expect(makeSketch("free", [{ x: 1, y: 1 }], "a")).toBeNull();
    expect(makeSketch("circle", [{ x: 0, y: 0 }, { x: 5, y: 0 }], "a")).not.toBeNull();
  });

  it("garis: dua titik saja walau jalur panjang", () => {
    const s = makeSketch("line", [{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 4, y: 0 }], "a")!;
    expect(s.points).toEqual([{ x: 0, y: 0 }, { x: 4, y: 0 }]);
  });

  it("fillSketch garis menyebar merata dari awal ke akhir", () => {
    let show = createEmptyShow();
    for (let i = 0; i < 5; i++) show = addPerformer(show, "set-1", { x: 10 + i, y: 10 }, `p${i}`);
    const sk = makeSketch("line", [{ x: 50, y: 20 }, { x: 70, y: 20 }], "k")!;
    const out = fillSketch(show.sets[0].positions, ["p0", "p1", "p2", "p3", "p4"], sk);
    expect(out.p0).toEqual({ x: 50, y: 20 });
    expect(out.p4).toEqual({ x: 70, y: 20 });
    expect(out.p2.x).toBeCloseTo(60);
  });

  it("fillSketch lingkaran: semua pada radius yang sama dan berbeda", () => {
    let show = createEmptyShow();
    for (let i = 0; i < 8; i++) show = addPerformer(show, "set-1", { x: 10 + i, y: 10 }, `p${i}`);
    const sk = makeSketch("circle", [{ x: 60, y: 26 }, { x: 66, y: 26 }], "k")!;
    const ids = Array.from({ length: 8 }, (_, i) => `p${i}`);
    const out = fillSketch(show.sets[0].positions, ids, sk);
    const pts = ids.map((id) => out[id]);
    for (const p of pts) expect(dist(p, { x: 60, y: 26 })).toBeCloseTo(6, 1);
    expect(new Set(pts.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`)).size).toBe(8);
  });

  it("outline lingkaran tertutup", () => {
    const o = sketchOutline(makeSketch("circle", [{ x: 0, y: 0 }, { x: 3, y: 0 }], "k")!);
    expect(dist(o[0], o[o.length - 1])).toBeLessThan(1e-9);
  });

  it("tambah/hapus sketsa pada set; menghapus yang terakhir membuang field", () => {
    const show = createEmptyShow();
    const sk = makeSketch("line", [{ x: 0, y: 0 }, { x: 1, y: 0 }], "k")!;
    const withSk = addSketchTo(show.sets[0], sk);
    expect(withSk.sketches).toHaveLength(1);
    expect("sketches" in removeSketchFrom(withSk, "k")).toBe(false);
  });

  it("round trip file dan validasi", () => {
    const show = createEmptyShow();
    const sk = makeSketch("free", [{ x: 0, y: 0 }, { x: 1, y: 2 }, { x: 3, y: 1 }], "k")!;
    const s2 = { ...show, sets: [addSketchTo(show.sets[0], sk)] };
    expect(parseShow(serializeShow(s2))).toEqual(s2);
    const bad = { ...s2, sets: [{ ...s2.sets[0], sketches: [{ id: "k", kind: "wavy", points: [] }] }] };
    expect(() => parseShow(JSON.stringify({ version: 4, show: bad }))).toThrow(/sketsa/);
  });
});
