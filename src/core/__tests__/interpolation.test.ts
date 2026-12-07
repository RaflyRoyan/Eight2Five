import { describe, expect, it } from "vitest";
import { interpolatePositions, positionsAtCount } from "../interpolation";
import type { DrillSet } from "../model";

describe("interpolatePositions", () => {
  const a = { p1: { x: 0, y: 0 }, p2: { x: 10, y: 10 } };
  const b = { p1: { x: 10, y: 20 }, p2: { x: 10, y: 10 } };

  it("t=0 dan t=1 mengembalikan ujung", () => {
    expect(interpolatePositions(a, b, 0)).toEqual(a);
    expect(interpolatePositions(a, b, 1)).toEqual(b);
  });
  it("t=0.5 titik tengah", () => {
    expect(interpolatePositions(a, b, 0.5).p1).toEqual({ x: 5, y: 10 });
  });
  it("t di-clamp", () => {
    expect(interpolatePositions(a, b, -3)).toEqual(a);
    expect(interpolatePositions(a, b, 7)).toEqual(b);
  });
  it("performer hanya di satu sisi tidak bergerak", () => {
    const out = interpolatePositions({ p1: { x: 1, y: 1 } }, { p2: { x: 5, y: 5 } }, 0.5);
    expect(out).toEqual({ p1: { x: 1, y: 1 }, p2: { x: 5, y: 5 } });
  });
});

describe("positionsAtCount", () => {
  const sets: DrillSet[] = [
    { id: "a", name: "1", startCount: 0, durationCounts: 8, positions: { p: { x: 0, y: 0 } } },
    { id: "b", name: "2", startCount: 8, durationCounts: 8, positions: { p: { x: 8, y: 16 } } },
  ];
  it("di tengah dua set", () => expect(positionsAtCount(sets, 4).p).toEqual({ x: 4, y: 8 }));
  it("tepat di set", () => expect(positionsAtCount(sets, 8).p).toEqual({ x: 8, y: 16 }));
  it("sebelum awal dan setelah akhir", () => {
    expect(positionsAtCount(sets, -5).p).toEqual({ x: 0, y: 0 });
    expect(positionsAtCount(sets, 99).p).toEqual({ x: 8, y: 16 });
  });
  it("tanpa set", () => expect(positionsAtCount([], 3)).toEqual({}));
});
