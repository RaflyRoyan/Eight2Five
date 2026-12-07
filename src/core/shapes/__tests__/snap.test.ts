import { describe, expect, it } from "vitest";
import { DEFAULT_SNAP, isSnapActive, snapPoint, snapPositions } from "..";
import { hashYards } from "../../field";
import type { SnapOptions } from "../../contracts";
import { deepFreeze, makePositions } from "./helpers";

const opts = (o: Partial<SnapOptions>): SnapOptions => ({ ...DEFAULT_SNAP, ...o });

describe("snap", () => {
  it("tanpa opsi = tidak berubah", () => {
    expect(snapPoint({ x: 13.37, y: 7.77 }, DEFAULT_SNAP)).toEqual({ x: 13.37, y: 7.77 });
    expect(isSnapActive(DEFAULT_SNAP)).toBe(false);
  });
  it("grid step 0.625", () => {
    const p = snapPoint({ x: 13.2, y: 7.8 }, opts({ stepGrid: true }));
    expect(p.x).toBeCloseTo(13.125, 9);
    expect(p.y).toBeCloseTo(7.5, 9);
    expect(snapPoint({ x: 10, y: 0 }, opts({ stepGrid: true }))).toEqual({ x: 10, y: 0 });
  });
  it("garis yard 5-yard (x = 10 + 5k) dalam ambang", () => {
    expect(snapPoint({ x: 24.4, y: 7.77 }, opts({ yardLines: true }))).toEqual({ x: 25, y: 7.77 });
    expect(snapPoint({ x: 60.4, y: 1 }, opts({ yardLines: true })).x).toBe(60);
    // di luar ambang (1 yd) tidak ditarik
    expect(snapPoint({ x: 27.6, y: 1 }, opts({ yardLines: true })).x).toBe(27.6);
  });
  it("hash mengikuti standar, front/back, dalam ambang", () => {
    const hs = hashYards("nfl");
    expect(snapPoint({ x: 30, y: hs.front + 0.4 }, opts({ hash: true, hashStandard: "nfl" })).y).toBeCloseTo(hs.front, 9);
    expect(snapPoint({ x: 30, y: hs.back - 0.4 }, opts({ hash: true, hashStandard: "nfl" })).y).toBeCloseTo(hs.back, 9);
    expect(snapPoint({ x: 30, y: 30 }, opts({ hash: true })).y).toBe(30);
    const hc = hashYards("college");
    expect(snapPoint({ x: 30, y: hc.front + 0.9 }, opts({ hash: true, hashStandard: "college" })).y).toBeCloseTo(hc.front, 9);
  });
  it("kombinasi: hash menimpa grid bila dekat, selain itu grid", () => {
    const hc = hashYards("college");
    const near = snapPoint({ x: 30.1, y: hc.front + 0.2 }, opts({ stepGrid: true, hash: true }));
    expect(near.y).toBeCloseTo(hc.front, 9);
    const far = snapPoint({ x: 30.1, y: 30.2 }, opts({ stepGrid: true, hash: true }));
    expect(far.y).toBeCloseTo(30, 9); // 48 step * 0.625
  });
  it("indoor: garis yard/hash diabaikan, grid tetap", () => {
    expect(snapPoint({ x: 14.9, y: 7.2 }, opts({ yardLines: true, hash: true }), "indoor")).toEqual({ x: 14.9, y: 7.2 });
    expect(snapPoint({ x: 14.9, y: 7.2 }, opts({ stepGrid: true }), "indoor").x).toBeCloseTo(15, 9);
  });
  it("snapPositions: hanya ids, tidak memutasi", () => {
    const { positions, ids } = makePositions(3);
    deepFreeze(positions);
    const r = snapPositions(positions, ids.slice(0, 2), opts({ stepGrid: true }));
    expect(r.p2).toEqual(positions.p2);
    expect(r.p0.x / 0.625).toBeCloseTo(Math.round(r.p0.x / 0.625), 9);
    expect(r.other).toEqual(positions.other);
    expect(snapPositions({}, [], opts({ stepGrid: true }))).toEqual({});
  });
});
