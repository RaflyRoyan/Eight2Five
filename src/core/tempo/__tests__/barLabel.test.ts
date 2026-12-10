import { describe, expect, it } from "vitest";
import { makeBarLabeler } from "../barLabel";
import { createTempoMap } from "../tempoMap";

const mk = (extra: Partial<Parameters<typeof createTempoMap>[0]> = {}) =>
  makeBarLabeler(createTempoMap({ tempo: 120, timeSignature: { beats: 4, unit: 4 }, tempoMap: [], ...extra }));

describe("makeBarLabeler", () => {
  it("8 count di 4/4 = 2 birama", () => {
    expect(mk()(0, 8)).toBe("birama 1–2 · 2 birama 4/4");
  });
  it("set kedua mulai di birama 3", () => {
    expect(mk()(8, 4)).toBe("birama 3 · 1 birama 4/4");
  });
  it("sisa count", () => {
    expect(mk()(0, 11)).toBe("birama 1–3 · 2 birama + 3 count 4/4");
  });
  it("mulai di tengah birama", () => {
    expect(mk()(2, 6)).toBe("birama 1–2 (mulai ketuk 3) · 1 birama + 2 count 4/4");
  });
  it("3/4", () => {
    expect(mk({ timeSignature: { beats: 3, unit: 4 } })(0, 12)).toBe("birama 1–4 · 4 birama 3/4");
  });
  it("birama berubah di dalam set", () => {
    const l = mk({ tempoMap: [{ count: 8, bpm: 120, timeSignature: { beats: 3, unit: 4 } }] });
    expect(l(4, 12)).toBe("birama 2–5 · 4/4→3/4");
    expect(l(8, 6)).toBe("birama 3–4 · 2 birama 3/4");
  });
  it("durasi 0 kosong", () => {
    expect(mk()(0, 0)).toBe("");
  });
});
