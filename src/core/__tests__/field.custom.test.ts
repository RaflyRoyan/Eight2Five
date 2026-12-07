import { describe, expect, it } from "vitest";
import { fieldBounds, fieldKey, fromYards, getFieldSpec, presetField, toYards, YARDS_PER_METER } from "../field";
import { guideLines } from "../guides";
import type { DrillSet, FieldConfig } from "../model";
import { toNotation } from "../notation";
import { parseShow } from "../project";

const custom = (over: Partial<FieldConfig> = {}): FieldConfig => ({ ...presetField("custom"), width: 40, height: 30, ...over });

describe("satuan", () => {
  it("meter ↔ yard (1 yd = 0,9144 m)", () => {
    expect(toYards(0.9144, "meter")).toBeCloseTo(1, 9);
    expect(toYards(10, "yard")).toBe(10);
    expect(fromYards(toYards(25, "meter"), "meter")).toBeCloseTo(25, 9);
    expect(YARDS_PER_METER).toBeCloseTo(1.09361, 4);
  });
});

describe("geometri lapangan", () => {
  it("preset dan konfigurasi memberi ukuran yang benar", () => {
    expect(getFieldSpec("football")).toEqual({ width: 120, height: 160 / 3 });
    expect(getFieldSpec(custom())).toEqual({ width: 40, height: 30 });
  });
  it("fieldBounds: area tim bila ada, kalau tidak seluruh lapangan", () => {
    expect(fieldBounds(custom())).toEqual({ x: 0, y: 0, width: 40, height: 30 });
    expect(fieldBounds(custom({ teamArea: { x: 10, y: 5, width: 20, height: 15 } }))).toEqual({ x: 10, y: 5, width: 20, height: 15 });
  });
  it("fieldKey berubah bila ukuran, area, atau garis berubah", () => {
    const a = fieldKey(custom());
    expect(fieldKey(custom({ width: 41 }))).not.toBe(a);
    expect(fieldKey(custom({ guides: { count: 2, spacing: 5 } }))).not.toBe(a);
    expect(fieldKey(custom({ teamArea: { x: 0, y: 0, width: 1, height: 1 } }))).not.toBe(a);
  });
});

describe("garis panduan A/B/C", () => {
  it("A di tengah; B, C berpasangan kiri-kanan; urut kiri ke kanan", () => {
    const g = guideLines(custom({ guides: { count: 2, spacing: 5 } }));
    expect(g.map((l) => l.label)).toEqual(["C", "B", "A", "B", "C"]);
    expect(g.map((l) => l.x)).toEqual([10, 15, 20, 25, 30]);
    expect(g.map((l) => l.side)).toEqual(["left", "left", "center", "right", "right"]);
  });
  it("tengah mengikuti area tim", () => {
    const g = guideLines(custom({ teamArea: { x: 10, y: 0, width: 10, height: 10 }, guides: { count: 1, spacing: 3 } }));
    expect(g.map((l) => l.x)).toEqual([12, 15, 18]);
  });
  it("garis di luar lapangan dibuang; tanpa pengaturan = kosong; count dibatasi 25", () => {
    expect(guideLines(custom({ guides: { count: 4, spacing: 12 } })).map((l) => l.label)).toEqual(["B", "A", "B"]);
    expect(guideLines(custom())).toEqual([]);
    expect(guideLines(custom({ width: 1000, guides: { count: 99, spacing: 1 } }))).toHaveLength(51);
  });
});

describe("notasi lapangan kustom", () => {
  const withGuides = custom({ guides: { count: 2, spacing: 5 } });
  it("relatif ke garis terdekat dan tepi depan", () => {
    expect(toNotation({ x: 20, y: 0 }, withGuides)).toEqual({ x: "On line A", y: "On front edge" });
    expect(toNotation({ x: 25 + 2 * 0.625, y: 3 * 0.625 }, withGuides)).toEqual({
      x: "2 steps right of line B (right)",
      y: "3 steps behind front edge",
    });
    expect(toNotation({ x: 15 - 0.625, y: 0 }, withGuides).x).toBe("1 step left of line B (left)");
  });
  it("tanpa garis panduan: relatif tepi kiri area", () => {
    const f = custom({ teamArea: { x: 10, y: 5, width: 20, height: 20 } });
    expect(toNotation({ x: 10 + 4 * 0.625, y: 5 }, f)).toEqual({ x: "4 steps from left edge", y: "On front edge" });
  });
  it("football dengan area tim tetap pakai notasi yard line", () => {
    const f = { ...presetField("football"), teamArea: { x: 30, y: 5, width: 60, height: 40 } };
    expect(toNotation({ x: 45, y: 20 }, f).x).toBe("On 35 yard line (Side 1)");
  });
});

describe("migrasi v2 → v3", () => {
  const v2 = {
    version: 2,
    show: {
      name: "Lama", tempo: 120, timeSignature: { beats: 4, unit: 4 }, tempoMap: [], rehearsalMarks: [],
      fieldType: "indoor", hashStandard: "college", audio: null, validation: { minDistanceYards: 1, minStepsToFive: 6, checkBounds: true },
      performers: [{ id: "p1", label: "1", color: "#fff" }],
      sets: [{ id: "s1", name: "Set 1", startCount: 0, durationCounts: 8, positions: { p1: { x: 5, y: 5 } } }],
    },
  };
  it("fieldType → field preset, props kosong, propPlacements per set", () => {
    const s = parseShow(JSON.stringify(v2));
    expect(s.field).toEqual(presetField("indoor"));
    expect(s.props).toEqual([]);
    expect(s.sets[0].propPlacements).toEqual({});
    expect(s.sets[0].positions.p1).toEqual({ x: 5, y: 5 });
    expect("fieldType" in s).toBe(false);
  });
  it("fieldType tidak dikenal di v2 ditolak", () => {
    expect(() => parseShow(JSON.stringify({ ...v2, show: { ...v2.show, fieldType: "pool" } }))).toThrow(/fieldType/);
  });
});

import { performersOutside, validateFieldConfig } from "../fieldCheck";

describe("validateFieldConfig & performersOutside", () => {
  it("konfigurasi valid dan tidak valid", () => {
    expect(validateFieldConfig(custom())).toEqual([]);
    expect(validateFieldConfig(custom({ width: 0 }))).toHaveLength(1);
    expect(validateFieldConfig(custom({ teamArea: { x: 30, y: 0, width: 20, height: 10 } }))).toEqual(["Area tim harus berada di dalam lapangan."]);
    expect(validateFieldConfig(custom({ guides: { count: 30, spacing: 0 } }))).toHaveLength(2);
  });
  it("hitung performer di luar area kerja (unik lintas set)", () => {
    const sets: DrillSet[] = [
      { id: "a", name: "a", startCount: 0, durationCounts: 8, positions: { p1: { x: 5, y: 5 }, p2: { x: 50, y: 5 } } },
      { id: "b", name: "b", startCount: 8, durationCounts: 8, positions: { p1: { x: 6, y: 5 }, p2: { x: 55, y: 5 }, p3: { x: 1, y: 1 } } },
    ];
    expect(performersOutside(sets, custom())).toBe(1); // p2
    expect(performersOutside(sets, custom({ teamArea: { x: 4, y: 4, width: 10, height: 10 } }))).toBe(2); // p2, p3
  });
});
