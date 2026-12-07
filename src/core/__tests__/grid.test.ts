import { describe, expect, it } from "vitest";
import { GOAL_LINE_LEFT, YARDS_PER_STEP } from "../field";
import { gridLines, visibleGridLevels } from "../grid";

describe("gridLines", () => {
  it("football: jarak 1 step, tingkat 1/4/8, tanpa garis di tepi", () => {
    const xs = gridLines("football").filter((l) => l.axis === "x");
    expect(xs[0].at).toBeCloseTo(YARDS_PER_STEP);
    expect(xs).toHaveLength(191); // 192 step di 120 yd, tepi 0 dan 120 dikecualikan
    expect(xs.find((l) => l.at === 8 * YARDS_PER_STEP)?.level).toBe("major");
    expect(xs.find((l) => l.at === 4 * YARDS_PER_STEP)?.level).toBe("medium");
    expect(xs.find((l) => l.at === 3 * YARDS_PER_STEP)?.level).toBe("minor");
  });
  it("garis major pada x jatuh tepat di garis yard 5 yd (goal line = 10)", () => {
    const majors = gridLines("football").filter((l) => l.axis === "x" && l.level === "major").map((l) => l.at);
    expect(majors).toContain(GOAL_LINE_LEFT);
    expect(majors).toContain(60);
    expect(majors.every((x) => Math.abs((x % 5)) < 1e-9)).toBe(true);
  });
  it("y dihitung dari sideline depan, semua di dalam lapangan", () => {
    const ys = gridLines("football").filter((l) => l.axis === "y");
    expect(ys[0].at).toBeCloseTo(YARDS_PER_STEP);
    expect(Math.max(...ys.map((l) => l.at))).toBeLessThan(160 / 3);
  });
  it("indoor: 30x20 yd", () => {
    const g = gridLines("indoor");
    expect(g.filter((l) => l.axis === "x")).toHaveLength(47);
    expect(g.filter((l) => l.axis === "y")).toHaveLength(31);
  });
  it("kerapatan: zoom jauh menyembunyikan minor dulu, lalu medium; major selalu ada", () => {
    expect(visibleGridLevels(8)).toEqual({ minor: true, medium: true, major: true });
    expect(visibleGridLevels(3)).toEqual({ minor: false, medium: true, major: true });
    expect(visibleGridLevels(1)).toEqual({ minor: false, medium: false, major: true });
  });
});
