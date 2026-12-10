import { describe, expect, it } from "vitest";
import { formatMeasurement, measureBetween } from "../measure";

describe("measureBetween", () => {
  it("horizontal 5 yd = 8 step, lurus", () => {
    const m = measureBetween({ x: 10, y: 5 }, { x: 15, y: 5 });
    expect(m.yards).toBeCloseTo(5);
    expect(m.steps).toBeCloseTo(8);
    expect(m.angleDeg).toBeCloseTo(0);
    expect(m.straight).toBe("horizontal");
  });
  it("vertikal ke bawah = 270 derajat", () => {
    const m = measureBetween({ x: 10, y: 10 }, { x: 10, y: 5 });
    expect(m.angleDeg).toBeCloseTo(270);
    expect(m.straight).toBe("vertical");
  });
  it("miring tidak lurus", () => {
    const m = measureBetween({ x: 0, y: 0 }, { x: 3, y: 4 });
    expect(m.yards).toBeCloseTo(5);
    expect(m.straight).toBeNull();
    expect(formatMeasurement(m)).toContain("5.00 yd");
  });
  it("nol", () => {
    expect(measureBetween({ x: 1, y: 1 }, { x: 1, y: 1 }).straight).toBeNull();
  });
});
