import { describe, expect, it } from "vitest";
import { rulerLabel, rulerTicks } from "../ruler";

describe("rulerTicks", () => {
  it("zoom jauh: tick besar tiap 10 yd, jarak >= 56 px", () => {
    const { ticks, majorEvery } = rulerTicks(0, 120, 6);
    expect(majorEvery).toBe(10);
    const majors = ticks.filter((t) => t.major);
    expect(majors.map((t) => t.at).slice(0, 3)).toEqual([0, 10, 20]);
    expect(majors.length).toBe(13);
  });
  it("zoom dekat: tick tiap step", () => {
    const { ticks, majorEvery } = rulerTicks(0, 5, 100);
    expect(majorEvery).toBe(0.625);
    expect(ticks[1].at).toBeCloseTo(0.625);
  });
  it("rentang kosong", () => {
    expect(rulerTicks(5, 5, 10).ticks).toEqual([]);
  });
  it("label", () => {
    expect(rulerLabel(10)).toBe("10");
    expect(rulerLabel(12.5)).toBe("12.5");
    expect(rulerLabel(0.625)).toBe("0.63");
  });
});
