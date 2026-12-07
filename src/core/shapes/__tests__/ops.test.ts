import { describe, expect, it } from "vitest";
import { alignOp, distributeOp, flipOp, positionDeltas, rotateOp, scaleOp, type AlignMode } from "..";
import { centroid } from "../geometry";
import { deepFreeze, makePositions, near, pts } from "./helpers";

const COUNTS = [0, 1, 2, 3, 10];
const MODES: AlignMode[] = ["left", "right", "top", "bottom", "centerH", "centerV"];

describe("operasi: umum", () => {
  for (const n of COUNTS) {
    it(`tidak crash, tidak memutasi, performer lain tetap (${n} performer)`, () => {
      const { positions, ids } = makePositions(n);
      deepFreeze(positions);
      deepFreeze(ids);
      const all = [
        ...MODES.map((mode) => alignOp(positions, { ids, mode })),
        distributeOp(positions, { ids, axis: "H" }),
        distributeOp(positions, { ids, axis: "V" }),
        rotateOp(positions, { ids, degrees: 37 }),
        flipOp(positions, { ids, axis: "H" }),
        flipOp(positions, { ids, axis: "V" }),
        scaleOp(positions, { ids, factor: 1.5 }),
      ];
      for (const r of all) {
        expect(r.other).toEqual({ x: 1, y: 2 });
        expect(Object.keys(r).length).toBe(Object.keys(positions).length);
        for (const p of Object.values(r)) expect(Number.isFinite(p.x + p.y)).toBe(true);
      }
    });
  }
  it("seleksi kosong = tanpa perubahan", () => {
    const { positions } = makePositions(4);
    expect(rotateOp(positions, { ids: [], degrees: 90 })).toEqual(positions);
    expect(alignOp(positions, { ids: [], mode: "left" })).toEqual(positions);
  });
});

describe("align", () => {
  const { positions, ids } = makePositions(10);
  const ps = pts(positions, ids);
  const minX = Math.min(...ps.map((p) => p.x));
  const maxX = Math.max(...ps.map((p) => p.x));
  const minY = Math.min(...ps.map((p) => p.y));
  const maxY = Math.max(...ps.map((p) => p.y));
  it("left/right/top/bottom", () => {
    expect(new Set(pts(alignOp(positions, { ids, mode: "left" }), ids).map((p) => p.x))).toEqual(new Set([minX]));
    expect(new Set(pts(alignOp(positions, { ids, mode: "right" }), ids).map((p) => p.x))).toEqual(new Set([maxX]));
    expect(new Set(pts(alignOp(positions, { ids, mode: "top" }), ids).map((p) => p.y))).toEqual(new Set([maxY]));
    expect(new Set(pts(alignOp(positions, { ids, mode: "bottom" }), ids).map((p) => p.y))).toEqual(new Set([minY]));
  });
  it("tengah H/V ke tengah kotak pembatas; sumbu lain tetap", () => {
    const h = alignOp(positions, { ids, mode: "centerH" });
    for (const id of ids) {
      expect(h[id].x).toBe((minX + maxX) / 2);
      expect(h[id].y).toBe(positions[id].y);
    }
    const v = alignOp(positions, { ids, mode: "centerV" });
    for (const id of ids) expect(v[id].y).toBe((minY + maxY) / 2);
  });
  it("hanya ids yang terpengaruh", () => {
    const r = alignOp(positions, { ids: ["p0", "p1"], mode: "left" });
    expect(r.p2).toEqual(positions.p2);
  });
});

describe("distribute", () => {
  it("jarak sama, ujung tetap, urut menurut koordinat", () => {
    const positions = { a: { x: 0, y: 1 }, b: { x: 1, y: 2 }, c: { x: 10, y: 3 }, d: { x: 2, y: 4 } };
    const r = distributeOp(positions, { ids: ["a", "b", "c", "d"], axis: "H" });
    expect(r.a).toEqual({ x: 0, y: 1 });
    expect(r.c).toEqual({ x: 10, y: 3 });
    expect(r.b.x).toBeCloseTo(10 / 3, 9);
    expect(r.d.x).toBeCloseTo(20 / 3, 9);
    expect(r.d.y).toBe(4);
  });
  it("V untuk 10 performer: gap sama", () => {
    const { positions, ids } = makePositions(10);
    const r = distributeOp(positions, { ids, axis: "V" });
    const ys = pts(r, ids).map((p) => p.y).sort((a, b) => a - b);
    for (let i = 1; i < ys.length; i++) expect(near(ys[i] - ys[i - 1], (ys[9] - ys[0]) / 9, 1e-9)).toBe(true);
  });
  it("kurang dari 3 performer tak berubah", () => {
    const { positions, ids } = makePositions(2);
    expect(distributeOp(positions, { ids, axis: "H" })).toEqual(positions);
  });
});

describe("rotate / flip / scale", () => {
  it("rotate 90 derajat sekitar centroid; centroid & jarak terjaga", () => {
    const { positions, ids } = makePositions(10);
    const before = centroid(pts(positions, ids));
    const r = rotateOp(positions, { ids, degrees: 90 });
    const after = centroid(pts(r, ids));
    expect(near(before.x, after.x) && near(before.y, after.y)).toBe(true);
    for (const id of ids) {
      expect(near(Math.hypot(positions[id].x - before.x, positions[id].y - before.y), Math.hypot(r[id].x - after.x, r[id].y - after.y))).toBe(true);
    }
    const two = { a: { x: 0, y: 0 }, b: { x: 2, y: 0 } };
    const q = rotateOp(two, { ids: ["a", "b"], degrees: 90 });
    expect(q.a.x).toBeCloseTo(1, 9);
    expect(q.a.y).toBeCloseTo(-1, 9);
    expect(q.b.y).toBeCloseTo(1, 9);
  });
  it("rotate 360 = identik; 1 performer tak bergerak", () => {
    const { positions, ids } = makePositions(3);
    const r = rotateOp(positions, { ids, degrees: 360 });
    for (const id of ids) expect(near(r[id].x, positions[id].x, 1e-9) && near(r[id].y, positions[id].y, 1e-9)).toBe(true);
    const one = makePositions(1);
    expect(rotateOp(one.positions, { ids: one.ids, degrees: 45 }).p0).toEqual(one.positions.p0);
  });
  it("flip H cermin x, y tetap; dua kali = asal", () => {
    const { positions, ids } = makePositions(10);
    const f = flipOp(positions, { ids, axis: "H" });
    for (const id of ids) expect(f[id].y).toBe(positions[id].y);
    const ff = flipOp(f, { ids, axis: "H" });
    for (const id of ids) expect(near(ff[id].x, positions[id].x, 1e-9)).toBe(true);
    const v = flipOp({ a: { x: 0, y: 0 }, b: { x: 0, y: 4 } }, { ids: ["a", "b"], axis: "V" });
    expect(v.a.y).toBe(4);
    expect(v.b.y).toBe(0);
  });
  it("scale: expand/contract sekitar centroid; faktor tak valid diabaikan", () => {
    const { positions, ids } = makePositions(10);
    const c = centroid(pts(positions, ids));
    const r = scaleOp(positions, { ids, factor: 2 });
    const c2 = centroid(pts(r, ids));
    expect(near(c.x, c2.x) && near(c.y, c2.y)).toBe(true);
    expect(near(r.p0.x - c.x, 2 * (positions.p0.x - c.x))).toBe(true);
    const half = scaleOp(positions, { ids, factor: 0.5 });
    expect(near(half.p0.y - c.y, 0.5 * (positions.p0.y - c.y))).toBe(true);
    expect(scaleOp(positions, { ids, factor: 0 })).toEqual(positions);
    expect(scaleOp(positions, { ids, factor: -1 })).toEqual(positions);
    expect(scaleOp(positions, { ids, factor: NaN })).toEqual(positions);
  });
});

describe("positionDeltas", () => {
  it("hanya yang berubah; baru = lama + delta", () => {
    const { positions, ids } = makePositions(3);
    const after = alignOp(positions, { ids, mode: "left" });
    const d = positionDeltas(positions, after, ids);
    for (const [id, v] of Object.entries(d)) expect(near(positions[id].x + v.x, after[id].x, 1e-12)).toBe(true);
    expect(Object.keys(positionDeltas(positions, positions, ids))).toHaveLength(0);
  });
});
