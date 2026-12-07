import { describe, expect, it } from "vitest";
import { CURRENT_VERSION, type Show } from "../model";
import { addPerformer, addSet, movePerformers } from "../ops";
import { createEmptyShow, parseShow, serializeShow } from "../project";

function richShow(): Show {
  let s = createEmptyShow("Show Ünïcode 日本語 \"quote\"");
  s = { ...s, tempo: 137.5, timeSignature: { beats: 6, unit: 8 }, fieldType: "indoor" };
  s = addPerformer(s, "set-1", { x: 60.3125, y: 26.666666666666668 }, "p1");
  s = addPerformer(s, "set-1", { x: 0, y: 0 }, "p2");
  s = { ...s, performers: s.performers.map((p, i) => (i === 0 ? { ...p, instrument: "Trumpet" } : p)) };
  s = addSet(s, "set-1", "set-2");
  s = movePerformers(s, "set-2", { p1: { x: -3.5, y: 1e-7 } });
  return s;
}

describe(".drill round-trip", () => {
  it("serialize → parse menghasilkan objek yang sama persis", () => {
    const show = richShow();
    expect(parseShow(serializeShow(show))).toStrictEqual(show);
  });
  it("serialize → parse → serialize stabil (byte-identik)", () => {
    const text = serializeShow(richShow());
    expect(serializeShow(parseShow(text))).toBe(text);
  });
  it("file kosong baru juga round-trip", () => {
    const show = createEmptyShow();
    expect(parseShow(serializeShow(show))).toStrictEqual(show);
  });
  it("menulis field version terkini", () => {
    expect(JSON.parse(serializeShow(createEmptyShow())).version).toBe(CURRENT_VERSION);
  });
});

describe(".drill file tidak valid", () => {
  const valid = JSON.parse(serializeShow(richShow()));
  const clone = () => structuredClone(valid);

  const cases: [string, () => string, RegExp][] = [
    ["string kosong", () => "", /bukan JSON/],
    ["bukan JSON", () => "{not json", /bukan JSON/],
    ["JSON null", () => "null", /version/],
    ["array", () => "[]", /version/],
    ["tanpa version", () => JSON.stringify({ show: valid.show }), /version/],
    ["version string", () => JSON.stringify({ ...valid, version: "1" }), /version/],
    ["version 0 (terlalu lama)", () => JSON.stringify({ ...valid, version: 0 }), /tidak didukung/],
    ["version negatif", () => JSON.stringify({ ...valid, version: -1 }), /tidak didukung/],
    ["version pecahan", () => JSON.stringify({ ...valid, version: 1.5 }), /tidak didukung/],
    ["version dari masa depan", () => JSON.stringify({ ...valid, version: CURRENT_VERSION + 1 }), /lebih baru/],
    ["tanpa show", () => JSON.stringify({ version: 1 }), /show/],
    ["fieldType salah", () => JSON.stringify({ ...valid, show: { ...valid.show, fieldType: "pool" } }), /fieldType/],
    ["sets kosong", () => JSON.stringify({ ...valid, show: { ...valid.show, sets: [] } }), /sets/],
    ["performer tanpa id", () => { const f = clone(); delete f.show.performers[0].id; return JSON.stringify(f); }, /performer/],
    ["posisi bukan angka", () => { const f = clone(); f.show.sets[0].positions.p1.x = "10"; return JSON.stringify(f); }, /posisi/],
    ["posisi null (NaN/Infinity di JSON jadi null)", () => { const f = clone(); f.show.sets[0].positions.p1.y = null; return JSON.stringify(f); }, /posisi/],
    ["durationCounts hilang", () => { const f = clone(); delete f.show.sets[0].durationCounts; return JSON.stringify(f); }, /durationCounts/],
  ];

  it.each(cases)("%s → error jelas, tidak crash", (_name, make, msg) => {
    expect(() => parseShow(make())).toThrowError(msg);
    // selalu Error biasa dengan pesan manusiawi, bukan TypeError internal
    try {
      parseShow(make());
    } catch (e) {
      expect(e).toBeInstanceOf(Error);
      expect(e).not.toBeInstanceOf(TypeError);
    }
  });
});
