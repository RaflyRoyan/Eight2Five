import { describe, expect, it } from "vitest";
import { presetField } from "../field";
import type { DrillSet, Show } from "../model";
import { addSet } from "../ops";
import { createEmptyShow, parseShow, serializeShow } from "../project";
import { addProp, deleteProp, moveProp, propCorners, propsAt, propSize, updateProp } from "../props";

const base = (): Show => {
  const s = createEmptyShow("t");
  const set2: DrillSet = { id: "set-2", name: "Set 2", startCount: 8, durationCounts: 8, positions: {} };
  return { ...s, sets: [s.sets[0], set2] };
};

describe("operasi properti", () => {
  it("addProp: di tengah area kerja, muncul di set aktif dan sesudahnya", () => {
    const f = { ...presetField("custom"), width: 40, height: 20 };
    const show = addProp(base(), "set-2", f, "rect", "pr1");
    expect(show.props).toHaveLength(1);
    expect(show.sets[0].propPlacements?.pr1).toBeUndefined();
    expect(show.sets[1].propPlacements?.pr1).toEqual({ x: 20, y: 10, rotation: 0 });
  });
  it("addProp memakai area tim sebagai tengah", () => {
    const f = { ...presetField("custom"), width: 40, height: 20, teamArea: { x: 10, y: 0, width: 10, height: 10 } };
    expect(addProp(base(), "set-1", f, "circle", "c").sets[0].propPlacements?.c).toEqual({ x: 15, y: 5, rotation: 0 });
  });
  it("moveProp hanya mengubah set itu; updateProp mengubah atribut; deleteProp menghapus di semua set", () => {
    let s = addProp(base(), "set-1", "football", "square", "q");
    s = moveProp(s, "set-2", "q", { x: 70, rotation: 45 });
    expect(s.sets[0].propPlacements?.q.x).toBe(60);
    expect(s.sets[1].propPlacements?.q).toEqual({ x: 70, y: s.sets[1].propPlacements!.q.y, rotation: 45 });
    s = updateProp(s, "q", { label: "Panggung", color: "#111111" });
    expect(s.props[0]).toMatchObject({ label: "Panggung", color: "#111111" });
    s = deleteProp(s, "q");
    expect(s.props).toHaveLength(0);
    expect(s.sets.every((x) => !x.propPlacements?.q)).toBe(true);
  });
  it("addSet menyalin penempatan properti (tidak berbagi objek)", () => {
    const s = addSet(addProp(base(), "set-1", "football", "rect", "r"), "set-1", "new");
    const a = s.sets.find((x) => x.id === "set-1")!.propPlacements!.r;
    const b = s.sets.find((x) => x.id === "new")!.propPlacements!.r;
    expect(b).toEqual(a);
    expect(b).not.toBe(a);
  });
});

describe("propsAt (interpolasi)", () => {
  const s0 = addProp(base(), "set-1", "football", "rect", "r");
  const show = moveProp(moveProp(s0, "set-1", "r", { x: 10, y: 10, rotation: 0 }), "set-2", "r", { x: 30, y: 20, rotation: 90 });
  it("awal, tengah transisi, dan setelah set terakhir", () => {
    expect(propsAt(show, 0).r).toEqual({ x: 10, y: 10, rotation: 0 });
    expect(propsAt(show, 4).r).toEqual({ x: 20, y: 15, rotation: 45 });
    expect(propsAt(show, 8).r).toEqual({ x: 30, y: 20, rotation: 90 });
    expect(propsAt(show, 999).r).toEqual({ x: 30, y: 20, rotation: 90 });
  });
  it("rotasi tidak dipendekkan (0 → 360 berputar penuh)", () => {
    const spin = moveProp(show, "set-2", "r", { rotation: 360 });
    expect(propsAt(spin, 4).r.rotation).toBe(180);
  });
  it("properti hanya di satu sisi diam di tempatnya; count NaN = 0", () => {
    const only = addProp(base(), "set-2", "football", "rect", "late");
    expect(propsAt(only, 4).late).toEqual({ x: 60, y: 160 / 6, rotation: 0 });
    expect(propsAt(show, NaN).r.x).toBe(10);
  });
});

describe("geometri", () => {
  it("ukuran efektif dan sudut sebelum/sesudah rotasi", () => {
    expect(propSize({ shape: "square", width: 3, height: 99 })).toEqual({ width: 3, height: 3 });
    const prop = { shape: "rect" as const, width: 4, height: 2 };
    expect(propCorners(prop, { x: 10, y: 10, rotation: 0 })).toEqual([{ x: 8, y: 9 }, { x: 8, y: 11 }, { x: 12, y: 11 }, { x: 12, y: 9 }]);
    const r = propCorners(prop, { x: 0, y: 0, rotation: 90 });
    expect(r[0].x).toBeCloseTo(1, 9);
    expect(r[0].y).toBeCloseTo(-2, 9);
  });
});

describe("file: round-trip dan validasi properti", () => {
  it("simpan/buka mempertahankan properti dan penempatan", () => {
    const show = moveProp(addProp(base(), "set-1", "football", "circle", "c"), "set-1", "c", { rotation: 30 });
    const back = parseShow(serializeShow(show));
    expect(back.props).toEqual(show.props);
    expect(back.sets[0].propPlacements).toEqual(show.sets[0].propPlacements);
  });
  it("properti rusak ditolak", () => {
    const f = JSON.parse(serializeShow(addProp(base(), "set-1", "football", "rect", "r")));
    f.show.props[0].shape = "hexagon";
    expect(() => parseShow(JSON.stringify(f))).toThrow(/properti/);
    const g = JSON.parse(serializeShow(addProp(base(), "set-1", "football", "rect", "r")));
    g.show.sets[0].propPlacements.r.x = "1";
    expect(() => parseShow(JSON.stringify(g))).toThrow(/propPlacements/);
  });
});
