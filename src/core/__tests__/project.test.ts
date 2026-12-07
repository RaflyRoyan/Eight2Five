import { describe, expect, it } from "vitest";
import { addPerformer, addSet, deletePerformers, deleteSet, duplicateSet, movePerformers } from "../ops";
import { createEmptyShow, parseShow, serializeShow } from "../project";

describe("project file", () => {
  it("round trip", () => {
    const s = addPerformer(createEmptyShow("X"), "set-1", { x: 60, y: 20 }, "p1");
    expect(parseShow(serializeShow(s))).toEqual(s);
  });
  it("tolak JSON rusak, tanpa version, versi lebih baru", () => {
    expect(() => parseShow("{")).toThrow();
    expect(() => parseShow("{}")).toThrow(/version/);
    expect(() => parseShow(JSON.stringify({ version: 99, show: {} }))).toThrow(/lebih baru/);
  });
  it("tolak show tidak valid", () => {
    expect(() => parseShow(JSON.stringify({ version: 1, show: { name: "a" } }))).toThrow();
  });
});

describe("ops", () => {
  it("performer baru hanya di set aktif dan sesudahnya", () => {
    let s = createEmptyShow();
    s = addSet(s, "set-1", "set-2");
    s = addPerformer(s, "set-2", { x: 1, y: 2 }, "p1");
    expect(s.sets[0].positions.p1).toBeUndefined();
    expect(s.sets[1].positions.p1).toEqual({ x: 1, y: 2 });
  });
  it("move hanya di set tertentu", () => {
    let s = addPerformer(createEmptyShow(), "set-1", { x: 1, y: 1 }, "p1");
    s = duplicateSet(s, "set-1", "set-2");
    s = movePerformers(s, "set-2", { p1: { x: 9, y: 9 } });
    expect(s.sets[0].positions.p1).toEqual({ x: 1, y: 1 });
    expect(s.sets[1].positions.p1).toEqual({ x: 9, y: 9 });
    expect(s.sets[1].startCount).toBe(8);
  });
  it("delete performer bersih di semua set", () => {
    let s = addPerformer(createEmptyShow(), "set-1", { x: 1, y: 1 }, "p1");
    s = deletePerformers(duplicateSet(s, "set-1", "set-2"), ["p1"]);
    expect(s.performers).toHaveLength(0);
    expect(s.sets.every((x) => !("p1" in x.positions))).toBe(true);
  });
  it("set terakhir tidak bisa dihapus", () => {
    const s = createEmptyShow();
    expect(deleteSet(s, "set-1")).toBe(s);
  });
});
