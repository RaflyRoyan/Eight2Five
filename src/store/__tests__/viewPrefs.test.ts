import { describe, expect, it } from "vitest";
import { DEFAULT_VIEW_PREFS, loadViewPrefs } from "../ui";

describe("loadViewPrefs", () => {
  it("kosong atau rusak = default", () => {
    expect(loadViewPrefs(null)).toEqual(DEFAULT_VIEW_PREFS);
    expect(loadViewPrefs("{rusak")).toEqual(DEFAULT_VIEW_PREFS);
  });
  it("nilai di luar batas dijepit atau dibuang", () => {
    const p = loadViewPrefs(JSON.stringify({ gridStep: 3, gridStrength: 99, gridWidth: 0, snapStep: 2, rulers: false }));
    expect(p).toEqual({ ...DEFAULT_VIEW_PREFS, gridStrength: 3, gridWidth: 1, snapStep: 2, rulers: false });
  });
});
