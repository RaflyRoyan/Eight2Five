import { describe, expect, it } from "vitest";
import { arcShape, bezierControlPoints, bezierShape, blockShape, circleShape, freehandShape, lineShape, shapeFromGesture, DEFAULT_TOOL_SETTINGS } from "..";
import { deepFreeze, gaps, makePositions, near, pts } from "./helpers";

const COUNTS = [0, 1, 2, 3, 10];

describe("bentuk: dasar", () => {
  for (const n of COUNTS) {
    it(`semua alat bekerja untuk ${n} performer, tidak memutasi masukan, performer lain tetap`, () => {
      const { positions, ids } = makePositions(n);
      deepFreeze(positions);
      deepFreeze(ids);
      const results = [
        lineShape(positions, { ids, from: { x: 10, y: 10 }, to: { x: 40, y: 10 } }),
        arcShape(positions, { ids, center: { x: 30, y: 20 }, radius: 8, startAngleDeg: 0, sweepDeg: 180 }),
        circleShape(positions, { ids, center: { x: 30, y: 20 }, radius: 8 }),
        blockShape(positions, { ids, a: { x: 10, y: 10 }, b: { x: 30, y: 20 }, rows: 2, cols: 5 }),
        bezierShape(positions, { ids, points: [{ x: 0, y: 0 }, { x: 10, y: 20 }, { x: 30, y: 0 }] }),
        freehandShape(positions, { ids, path: [{ x: 0, y: 0 }, { x: 5, y: 5 }, { x: 10, y: 0 }] }),
      ];
      for (const r of results) {
        expect(Object.keys(r).sort()).toEqual(Object.keys(positions).sort());
        expect(r.other).toEqual({ x: 1, y: 2 });
        for (const p of Object.values(r)) expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true);
        expect(r).not.toBe(positions);
      }
    });
  }

  it("seleksi kosong = salinan tanpa perubahan", () => {
    const { positions } = makePositions(3);
    const r = lineShape(positions, { ids: [], from: { x: 0, y: 0 }, to: { x: 1, y: 1 } });
    expect(r).toEqual(positions);
    expect(r.p0).not.toBe(positions.p0);
  });

  it("id yang tidak ada di posisi diabaikan dan tidak ditambahkan", () => {
    const { positions } = makePositions(2);
    const r = lineShape(positions, { ids: ["p0", "ghost", "p1", "p0"], from: { x: 0, y: 0 }, to: { x: 10, y: 0 } });
    expect(r.ghost).toBeUndefined();
    expect(r.p0).toEqual({ x: 0, y: 0 });
    expect(r.p1).toEqual({ x: 10, y: 0 });
  });
});

describe("garis", () => {
  it("1 performer di tengah; 2 di ujung", () => {
    const a = makePositions(1);
    expect(lineShape(a.positions, { ids: a.ids, from: { x: 0, y: 0 }, to: { x: 10, y: 4 } }).p0).toEqual({ x: 5, y: 2 });
    const b = makePositions(2);
    const r = lineShape(b.positions, { ids: b.ids, from: { x: 0, y: 0 }, to: { x: 10, y: 0 } });
    expect(r.p0).toEqual({ x: 0, y: 0 });
    expect(r.p1).toEqual({ x: 10, y: 0 });
  });
  it("jarak antar titik sama, urutan mengikuti ids", () => {
    const { positions, ids } = makePositions(10);
    const rev = [...ids].reverse();
    const r = lineShape(positions, { ids: rev, from: { x: 0, y: 0 }, to: { x: 9, y: 12 } });
    const g = gaps(pts(r, rev));
    for (const d of g) expect(near(d, 15 / 9)).toBe(true);
    expect(r.p9).toEqual({ x: 0, y: 0 });
  });
  it("garis nol panjang tidak mengubah apa pun", () => {
    const { positions, ids } = makePositions(3);
    expect(lineShape(positions, { ids, from: { x: 5, y: 5 }, to: { x: 5, y: 5 } })).toEqual(positions);
  });
});

describe("busur & lingkaran", () => {
  it("busur: jarak sama dan semua pada radius", () => {
    const { positions, ids } = makePositions(10);
    const c = { x: 30, y: 20 };
    const r = arcShape(positions, { ids, center: c, radius: 8, startAngleDeg: 20, sweepDeg: 150 });
    const p = pts(r, ids);
    for (const q of p) expect(near(Math.hypot(q.x - c.x, q.y - c.y), 8)).toBe(true);
    const g = gaps(p);
    for (const d of g) expect(near(d, g[0], 1e-9)).toBe(true);
    expect(near(p[0].x, c.x + 8 * Math.cos((20 * Math.PI) / 180))).toBe(true);
  });
  it("busur sapuan negatif berjalan searah jarum jam; sapuan 0 / radius 0 tak mengubah", () => {
    const { positions, ids } = makePositions(3);
    const r = arcShape(positions, { ids, center: { x: 0, y: 0 }, radius: 10, startAngleDeg: 0, sweepDeg: -180 });
    expect(r.p2.y).toBeCloseTo(0, 6);
    expect(r.p1.y).toBeCloseTo(-10, 6);
    expect(arcShape(positions, { ids, center: { x: 0, y: 0 }, radius: 10, startAngleDeg: 0, sweepDeg: 0 })).toEqual(positions);
    expect(arcShape(positions, { ids, center: { x: 0, y: 0 }, radius: 0, startAngleDeg: 0, sweepDeg: 90 })).toEqual(positions);
  });
  it("busur 1 performer di tengah sapuan", () => {
    const { positions, ids } = makePositions(1);
    const r = arcShape(positions, { ids, center: { x: 0, y: 0 }, radius: 10, startAngleDeg: 0, sweepDeg: 180 });
    expect(r.p0.x).toBeCloseTo(0, 6);
    expect(r.p0.y).toBeCloseTo(10, 6);
  });
  it("lingkaran: jarak antar titik berurutan sama (termasuk penutup) dan pada radius", () => {
    for (const n of [2, 3, 10]) {
      const { positions, ids } = makePositions(n);
      const c = { x: 50, y: 25 };
      const r = circleShape(positions, { ids, center: c, radius: 7 });
      const p = pts(r, ids);
      for (const q of p) expect(near(Math.hypot(q.x - c.x, q.y - c.y), 7)).toBe(true);
      const closed = gaps([...p, p[0]]);
      for (const d of closed) expect(near(d, closed[0], 1e-9)).toBe(true);
    }
  });
});

describe("blok", () => {
  it("grid baris x kolom terisi per baris", () => {
    const { positions, ids } = makePositions(6);
    const r = blockShape(positions, { ids, a: { x: 0, y: 0 }, b: { x: 20, y: 10 }, rows: 2, cols: 3 });
    expect(r.p0).toEqual({ x: 0, y: 0 });
    expect(r.p2).toEqual({ x: 20, y: 0 });
    expect(r.p3).toEqual({ x: 0, y: 10 });
    expect(r.p5).toEqual({ x: 20, y: 10 });
    expect(r.p1).toEqual({ x: 10, y: 0 });
  });
  it("baris ditambah otomatis bila kapasitas kurang; 1 performer di tengah", () => {
    const { positions, ids } = makePositions(10);
    const r = blockShape(positions, { ids, a: { x: 0, y: 0 }, b: { x: 8, y: 8 }, rows: 1, cols: 5 });
    expect(r.p9).toEqual({ x: 8, y: 8 });
    const one = makePositions(1);
    expect(blockShape(one.positions, { ids: one.ids, a: { x: 0, y: 0 }, b: { x: 8, y: 8 }, rows: 1, cols: 1 }).p0).toEqual({ x: 4, y: 4 });
  });
  it("kotak tanpa luas tidak mengubah apa pun", () => {
    const { positions, ids } = makePositions(4);
    expect(blockShape(positions, { ids, a: { x: 3, y: 3 }, b: { x: 3, y: 3 }, rows: 2, cols: 2 })).toEqual(positions);
  });
  it("sudut terbalik tetap valid; cols/rows tak valid dipaksa >= 1", () => {
    const { positions, ids } = makePositions(3);
    const r = blockShape(positions, { ids, a: { x: 10, y: 10 }, b: { x: 0, y: 0 }, rows: 0, cols: 0 });
    for (const p of Object.values(r)) expect(Number.isFinite(p.x)).toBe(true);
    expect(r.p0).toEqual({ x: 5, y: 10 });
  });
});

describe("bezier", () => {
  const sets = {
    quadratic: [{ x: 0, y: 0 }, { x: 10, y: 20 }, { x: 30, y: 0 }],
    cubic: [{ x: 0, y: 0 }, { x: 5, y: 20 }, { x: 25, y: -10 }, { x: 30, y: 5 }],
  };
  for (const [kind, points] of Object.entries(sets)) {
    it(`${kind}: jarak sepanjang kurva sama; ujung tepat di titik awal/akhir`, () => {
      const { positions, ids } = makePositions(10);
      const r = bezierShape(positions, { ids, points });
      const p = pts(r, ids);
      expect(near(p[0].x, points[0].x) && near(p[0].y, points[0].y)).toBe(true);
      const last = points[points.length - 1];
      expect(near(p[9].x, last.x, 1e-6) && near(p[9].y, last.y, 1e-6)).toBe(true);
      const g = gaps(p); // jarak tali busur ~ panjang kurva (toleransi kecil karena lengkung)
      const mean = g.reduce((a, b) => a + b, 0) / g.length;
      for (const d of g) expect(Math.abs(d - mean) / mean).toBeLessThan(0.02);
    });
  }
  it("jumlah titik kontrol salah (2 / 5) tidak mengubah apa pun", () => {
    const { positions, ids } = makePositions(3);
    expect(bezierShape(positions, { ids, points: [{ x: 0, y: 0 }, { x: 1, y: 1 }] })).toEqual(positions);
    expect(bezierShape(positions, { ids, points: Array(5).fill({ x: 0, y: 0 }) })).toEqual(positions);
  });
  it("bezier lurus (kontrol segaris) = jarak persis sama", () => {
    const { positions, ids } = makePositions(5);
    const r = bezierShape(positions, { ids, points: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 20, y: 0 }] });
    const g = gaps(pts(r, ids));
    for (const d of g) expect(near(d, 5, 1e-3)).toBe(true);
  });
});

describe("freehand", () => {
  it("polyline: jarak sepanjang jalur sama (tikungan siku)", () => {
    const { positions, ids } = makePositions(5);
    const r = freehandShape(positions, { ids, path: [{ x: 0, y: 0 }, { x: 8, y: 0 }, { x: 8, y: 8 }] });
    const p = pts(r, ids);
    expect(p[2]).toEqual({ x: 8, y: 0 });
    expect(p[4]).toEqual({ x: 8, y: 8 });
    expect(p[1]).toEqual({ x: 4, y: 0 });
  });
  it("jalur kosong / satu titik tidak mengubah apa pun", () => {
    const { positions, ids } = makePositions(3);
    expect(freehandShape(positions, { ids, path: [] })).toEqual(positions);
    expect(freehandShape(positions, { ids, path: [{ x: 1, y: 1 }] })).toEqual(positions);
    expect(freehandShape(positions, { ids, path: [{ x: 1, y: 1 }, { x: 1, y: 1 }] })).toEqual(positions);
  });
});

describe("shapeFromGesture", () => {
  it("memetakan alat ke bentuk", () => {
    const { positions, ids } = makePositions(4);
    const g = { start: { x: 20, y: 20 }, end: { x: 30, y: 20 } };
    const s = DEFAULT_TOOL_SETTINGS;
    const circle = shapeFromGesture("circle", positions, ids, g, s);
    expect(near(Math.hypot(circle.p0.x - 20, circle.p0.y - 20), 10)).toBe(true);
    expect(circle.p0.x).toBeCloseTo(30, 6);
    expect(shapeFromGesture("line", positions, ids, g, s).p3).toEqual({ x: 30, y: 20 });
    expect(shapeFromGesture("freehand", positions, ids, { ...g, path: [g.start, { x: 20, y: 30 }] }, s).p3).toEqual({ x: 20, y: 30 });
  });
  it("titik kontrol bezier: bulge 0 = lurus; jumlah sesuai jenis", () => {
    expect(bezierControlPoints({ x: 0, y: 0 }, { x: 10, y: 0 }, "quadratic", 0)[1]).toEqual({ x: 5, y: 0 });
    expect(bezierControlPoints({ x: 0, y: 0 }, { x: 10, y: 0 }, "cubic", 0.5)).toHaveLength(4);
    expect(bezierControlPoints({ x: 0, y: 0 }, { x: 10, y: 0 }, "quadratic", 0.5)[1]).toEqual({ x: 5, y: 5 });
  });
});
