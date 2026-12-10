import { describe, expect, it } from "vitest";
import type { Positions } from "../../model";
import { MAX_POLYGON_SIDES, counterMarchOp, dist, morphOp, pivotOp, polygonShape, pushOp, shapeFromGesture, spiralShape, staggerOp, straightenOp, DEFAULT_TOOL_SETTINGS } from "../index";

const line = (n: number): Positions => Object.fromEntries(Array.from({ length: n }, (_, i) => [`p${i}`, { x: 10 + i * 2, y: 20 }]));
const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);

describe("pivotOp", () => {
  it("pivot 90° di performer pertama memutar garis horizontal jadi vertikal", () => {
    const out = pivotOp(line(4), { ids: ids(4), about: "first", degrees: 90 });
    expect(out.p0).toEqual({ x: 10, y: 20 });
    expect(out.p3.x).toBeCloseTo(10);
    expect(out.p3.y).toBeCloseTo(26);
  });
  it("poros terakhir menjaga performer terakhir diam; jarak antar performer tetap", () => {
    const before = line(4);
    const out = pivotOp(before, { ids: ids(4), about: "last", degrees: 45 });
    expect(out.p3).toEqual(before.p3);
    expect(dist(out.p0, out.p1)).toBeCloseTo(dist(before.p0, before.p1));
  });
  it("seleksi kosong / derajat tidak valid tidak mengubah", () => {
    const before = line(3);
    expect(pivotOp(before, { ids: [], about: "first", degrees: 90 })).toEqual(before);
    expect(pivotOp(before, { ids: ids(3), about: "first", degrees: NaN })).toEqual(before);
  });
  it("tidak memutasi masukan", () => {
    const before = line(3);
    const copy = structuredClone(before);
    pivotOp(before, { ids: ids(3), about: "center", degrees: 30 });
    expect(before).toEqual(copy);
  });
});

describe("counterMarchOp", () => {
  it("membalik urutan; bentuk (himpunan posisi) tetap", () => {
    const before = line(4);
    const out = counterMarchOp(before, { ids: ids(4) });
    expect(out.p0).toEqual(before.p3);
    expect(out.p3).toEqual(before.p0);
    expect(out.p1).toEqual(before.p2);
  });
  it("jumlah ganjil: tengah diam", () => {
    const before = line(5);
    expect(counterMarchOp(before, { ids: ids(5) }).p2).toEqual(before.p2);
  });
  it("id di luar set diabaikan", () => {
    const before = line(3);
    const out = counterMarchOp(before, { ids: ["p0", "ghost", "p2"] });
    expect(out.p0).toEqual(before.p2);
    expect("ghost" in out).toBe(false);
  });
});

describe("staggerOp", () => {
  it("performer genap bergeser tegak lurus garis (sisi kiri = +y untuk garis ke arah +x)", () => {
    const out = staggerOp(line(4), { ids: ids(4), offset: 1.25 });
    expect(out.p0.y).toBe(20);
    expect(out.p1.y).toBeCloseTo(21.25);
    expect(out.p2.y).toBe(20);
    expect(out.p3.y).toBeCloseTo(21.25);
    expect(out.p1.x).toBeCloseTo(12);
  });
  it("garis miring jelas tetap miring", () => {
    const out = straightenOp({ a: { x: 0, y: 0 }, b: { x: 5.2, y: 4.8 }, c: { x: 10, y: 10 } }, { ids: ["a", "b", "c"] });
    expect(out.c.y - out.a.y).toBeGreaterThan(5);
  });
  it("kurang dari 2 performer tidak berubah", () => {
    expect(staggerOp(line(1), { ids: ids(1), offset: 2 })).toEqual(line(1));
  });
});

describe("pushOp dan morphOp", () => {
  it("push menggeser hanya yang dipilih", () => {
    const out = pushOp(line(3), { ids: ["p1"], dx: 1, dy: -2 });
    expect(out.p1).toEqual({ x: 13, y: 18 });
    expect(out.p0).toEqual({ x: 10, y: 20 });
  });
  it("morph 50% ke target, t dibatasi 0..1, tanpa target diabaikan", () => {
    const target: Positions = { p0: { x: 20, y: 40 } };
    expect(morphOp(line(2), { ids: ids(2), target, t: 0.5 }).p0).toEqual({ x: 15, y: 30 });
    expect(morphOp(line(2), { ids: ids(2), target, t: 9 }).p0).toEqual({ x: 20, y: 40 });
    expect(morphOp(line(2), { ids: ids(2), target, t: 0.5 }).p1).toEqual({ x: 12, y: 20 });
  });
});

describe("spiralShape dan polygonShape", () => {
  const start = { x: 60, y: 26 };
  it("spiral: performer pertama di radius terluar, terakhir di pusat, dan semua berbeda", () => {
    const out = spiralShape(line(10), { ids: ids(10), center: start, radius: 10, startAngleDeg: 0, turns: 2 });
    expect(dist(out.p0, start)).toBeCloseTo(10, 3);
    expect(dist(out.p9, start)).toBeLessThan(0.05);
    const keys = new Set(Object.values(out).map((p) => `${p.x.toFixed(3)},${p.y.toFixed(3)}`));
    expect(keys.size).toBe(10);
  });
  it("spiral dengan putaran tidak valid tidak mengubah", () => {
    const b = line(4);
    expect(spiralShape(b, { ids: ids(4), center: start, radius: 5, startAngleDeg: 0, turns: 0 })).toEqual(b);
    expect(spiralShape(b, { ids: ids(4), center: start, radius: 0, startAngleDeg: 0, turns: 2 })).toEqual(b);
  });
  it("poligon: segi empat dengan 4 performer menempati sudutnya", () => {
    const out = polygonShape(line(4), { ids: ids(4), center: start, radius: 5, startAngleDeg: 0, sides: 4 });
    expect(out.p0.x).toBeCloseTo(65);
    expect(out.p1.y).toBeCloseTo(31);
    for (const id of ids(4)) expect(dist(out[id], start)).toBeCloseTo(5);
  });
  it("poligon: jumlah sisi dibatasi", () => {
    const out = polygonShape(line(30), { ids: ids(30), center: start, radius: 5, startAngleDeg: 0, sides: 999 });
    expect(Object.keys(out)).toHaveLength(30);
    expect(MAX_POLYGON_SIDES).toBe(24);
  });
  it("shapeFromGesture mengenali alat baru", () => {
    const g = { start, end: { x: 70, y: 26 } };
    const a = shapeFromGesture("spiral", line(6), ids(6), g, DEFAULT_TOOL_SETTINGS);
    const b = shapeFromGesture("polygon", line(6), ids(6), g, DEFAULT_TOOL_SETTINGS);
    expect(dist(a.p0, start)).toBeCloseTo(10, 3);
    for (const id of ids(6)) expect(dist(b[id], start)).toBeGreaterThan(5);
  });
});

describe("straightenOp", () => {
  const wobbly: Positions = { a: { x: 0, y: 0.3 }, b: { x: 5, y: -0.2 }, c: { x: 10, y: 0.25 }, d: { x: 15, y: -0.3 } };
  it("meluruskan ke satu garis (semua y sama untuk garis horizontal)", () => {
    const out = straightenOp(wobbly, { ids: ["a", "b", "c", "d"] });
    const ys = Object.values(out).map((p) => p.y);
    expect(new Set(ys.map((y) => y.toFixed(9))).size).toBe(1); // tepat horizontal
    expect(out.a.x).toBeCloseTo(0, 0);
  });
  it("even: jarak antar performer sama", () => {
    const out = straightenOp({ a: { x: 0, y: 0 }, b: { x: 3, y: 0 }, c: { x: 10, y: 0 }, d: { x: 12, y: 0 } }, { ids: ["a", "b", "c", "d"], even: true });
    expect(out.b.x).toBeCloseTo(4);
    expect(out.c.x).toBeCloseTo(8);
  });
  it("garis vertikal tetap vertikal", () => {
    const out = straightenOp({ a: { x: 5, y: 0 }, b: { x: 5.2, y: 4 }, c: { x: 4.8, y: 8 } }, { ids: ["a", "b", "c"] });
    expect(out.a.x).toBeCloseTo(out.c.x, 9);
    expect(out.b.x).toBeCloseTo(out.a.x, 9);
  });
  it("kurang dari 2 performer tidak berubah", () => {
    expect(straightenOp({ a: { x: 1, y: 2 } }, { ids: ["a"] })).toEqual({ a: { x: 1, y: 2 } });
  });
});
