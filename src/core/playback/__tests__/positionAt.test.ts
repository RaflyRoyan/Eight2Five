import { describe, expect, it } from "vitest";
import { presetField } from "../../field";
import type { DrillSet, Show } from "../../model";
import { linearPath, type PathStrategy } from "../pathStrategy";
import { createPositionAt, positionAt, showEndCount } from "../positionAt";

const set = (id: string, startCount: number, durationCounts: number, positions: DrillSet["positions"]): DrillSet => ({
  id, name: id, startCount, durationCounts, positions,
});
const mk = (sets: DrillSet[]): Show =>
  ({
    name: "t", tempo: 120, timeSignature: { beats: 4, unit: 4 }, tempoMap: [], rehearsalMarks: [], field: presetField("football"), props: [], groups: [],
    hashStandard: "college", performers: [], sets, audio: null,
    validation: { minDistanceYards: 1, minStepsToFive: 6, checkBounds: true },
  }) as Show;

const two = mk([
  set("a", 0, 8, { p: { x: 0, y: 0 }, q: { x: 10, y: 10 } }),
  set("b", 8, 8, { p: { x: 8, y: 16 }, q: { x: 10, y: 10 } }),
]);

describe("positionAt: dua set", () => {
  it("awal transisi", () => expect(positionAt(two, 0).p).toEqual({ x: 0, y: 0 }));
  it("tengah transisi", () => expect(positionAt(two, 4).p).toEqual({ x: 4, y: 8 }));
  it("akhir transisi = posisi set tujuan persis", () => expect(positionAt(two, 8).p).toEqual({ x: 8, y: 16 }));
  it("pecahan count", () => expect(positionAt(two, 2.5).p).toEqual({ x: 2.5, y: 5 }));
  it("performer diam tetap diam", () => expect(positionAt(two, 3.3).q).toEqual({ x: 10, y: 10 }));
  it("tidak memutasi set (hasil salinan)", () => {
    const r = positionAt(two, 0);
    r.p.x = 99;
    expect(two.sets[0].positions.p.x).toBe(0);
  });
});

describe("positionAt: clamp", () => {
  it("negatif -> set pertama", () => expect(positionAt(two, -10).p).toEqual({ x: 0, y: 0 }));
  it("di atas akhir -> set terakhir", () => {
    expect(positionAt(two, 16).p).toEqual({ x: 8, y: 16 });
    expect(positionAt(two, 1e6).p).toEqual({ x: 8, y: 16 });
  });
  it("NaN dianggap 0, tanpa set kosong", () => {
    expect(positionAt(two, NaN).p).toEqual({ x: 0, y: 0 });
    expect(positionAt(mk([]), 3)).toEqual({});
  });
  it("satu set", () => expect(positionAt(mk([set("a", 0, 8, { p: { x: 1, y: 2 } })]), 5).p).toEqual({ x: 1, y: 2 }));
});

describe("positionAt: hold dan set berurutan", () => {
  const show = mk([
    set("a", 0, 4, { p: { x: 0, y: 0 } }),
    set("hold", 4, 2, { p: { x: 10, y: 0 } }),
    set("c", 6, 4, { p: { x: 10, y: 0 } }), // identik dengan "hold": 2 count diam
    set("d", 10, 4, { p: { x: 10, y: 20 } }),
  ]);
  it("transisi pertama", () => expect(positionAt(show, 2).p).toEqual({ x: 5, y: 0 }));
  it("hold: dua set identik tidak bergerak", () => {
    for (const c of [4, 4.5, 5, 5.99, 6]) expect(positionAt(show, c).p).toEqual({ x: 10, y: 0 });
  });
  it("transisi sesudah hold memakai durasi set asal", () => {
    expect(positionAt(show, 6).p).toEqual({ x: 10, y: 0 });
    expect(positionAt(show, 8).p).toEqual({ x: 10, y: 10 }); // set c dur 4: 6->10
    expect(positionAt(show, 10).p).toEqual({ x: 10, y: 20 });
    expect(positionAt(show, 12).p).toEqual({ x: 10, y: 20 });
  });
  it("durasi set asal berbeda dari jarak ke set berikut: menetap sampai set berikut dimulai", () => {
    const gap = mk([set("a", 0, 2, { p: { x: 0, y: 0 } }), set("b", 6, 4, { p: { x: 4, y: 0 } })]);
    expect(positionAt(gap, 1).p).toEqual({ x: 2, y: 0 });
    expect(positionAt(gap, 4).p).toEqual({ x: 4, y: 0 });
  });
  it("set tidak urut di array tetap benar", () => {
    const rev = mk([...two.sets].reverse());
    expect(positionAt(rev, 4).p).toEqual({ x: 4, y: 8 });
  });
  it("durationCounts 0 = lompat", () => {
    const z = mk([set("a", 0, 0, { p: { x: 0, y: 0 } }), set("b", 0, 4, { p: { x: 5, y: 5 } })]);
    expect(positionAt(z, 0.5).p).toEqual({ x: 5, y: 5 });
  });
  it("performer hanya di satu set tetap di tempat", () => {
    const s = mk([set("a", 0, 4, { p: { x: 0, y: 0 } }), set("b", 4, 4, { p: { x: 4, y: 0 }, n: { x: 7, y: 7 } })]);
    expect(positionAt(s, 2)).toEqual({ p: { x: 2, y: 0 }, n: { x: 7, y: 7 } });
  });
});

describe("showEndCount", () => {
  it("startCount + durationCounts set terakhir", () => {
    expect(showEndCount(two)).toBe(16);
    expect(showEndCount(mk([]))).toBe(0);
  });
});

describe("PathStrategy (titik perluasan)", () => {
  it("resolver per performer menggantikan linear", () => {
    const up: PathStrategy = { pointAt: (a, _b, t) => ({ x: a.x, y: a.y + t * 100 }) };
    const pa = createPositionAt((ctx) => (ctx.performerId === "p" ? up : undefined));
    const r = pa(two, 4);
    expect(r.p).toEqual({ x: 0, y: 50 });
    expect(r.q).toEqual({ x: 10, y: 10 });
  });
  it("linearPath ujung persis", () => {
    expect(linearPath.pointAt({ x: 0.1, y: 0.2 }, { x: 0.7, y: 0.3 }, 1, {} as never)).toEqual({ x: 0.7, y: 0.3 });
  });
});
