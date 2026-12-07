import { describe, expect, it } from "vitest";
import { stepsToYards, yardsToSteps } from "../field";
import { toNotation } from "../notation";

describe("8-to-5", () => {
  it("5 yard = 8 step", () => {
    expect(yardsToSteps(5)).toBe(8);
    expect(stepsToYards(8)).toBe(5);
  });
});

describe("toNotation football", () => {
  // x = 10 + k*5 → goal line = 10; 35 yard line sisi 1 = 10 + 35 = 45.
  it("tepat di yard line", () => {
    expect(toNotation({ x: 45, y: 20 }).x).toBe("On 35 yard line (Side 1)");
    expect(toNotation({ x: 60, y: 20 }).x).toBe("On 50 yard line");
    expect(toNotation({ x: 10, y: 0 }).x).toBe("On 0 yard line (Side 1)");
  });
  it("inside / outside sisi 1", () => {
    // 2 step = 1.25 yd. Ke arah 50 = inside.
    expect(toNotation({ x: 45 + 1.25, y: 20 }).x).toBe("2 steps inside 35 yard line (Side 1)");
    expect(toNotation({ x: 45 - 1.25, y: 20 }).x).toBe("2 steps outside 35 yard line (Side 1)");
  });
  it("inside / outside sisi 2 (cermin)", () => {
    // 35 sisi 2 = x 75.
    expect(toNotation({ x: 75 - 1.25, y: 20 }).x).toBe("2 steps inside 35 yard line (Side 2)");
    expect(toNotation({ x: 75 + 1.25, y: 20 }).x).toBe("2 steps outside 35 yard line (Side 2)");
  });
  it("1 step singular", () => {
    expect(toNotation({ x: 45.625, y: 20 }).x).toBe("1 step inside 35 yard line (Side 1)");
  });
  it("membulatkan ke 0.5 step", () => {
    // 0.3125 yd = 0.5 step
    expect(toNotation({ x: 45 + 0.3125, y: 20 }).x).toBe("0.5 steps inside 35 yard line (Side 1)");
  });
  it("vertikal", () => {
    expect(toNotation({ x: 60, y: 20 }).y).toBe("On front hash");
    expect(toNotation({ x: 60, y: 20 + 1.875 }).y).toBe("3 steps behind front hash");
    expect(toNotation({ x: 60, y: 20 - 1.875 }).y).toBe("3 steps in front of front hash");
    expect(toNotation({ x: 60, y: 5 }).y).toBe("8 steps behind front side line");
  });
});
