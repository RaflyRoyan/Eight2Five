import { describe, expect, it } from "vitest";
import { buildDrillChartPage } from "../export-data/chart";
import { PERFORMER_SHAPES, performerOutline, shapeOfPerformer } from "../performerShape";
import { CURRENT_VERSION } from "../model";
import { parseShow, serializeShow, createEmptyShow } from "../project";
import { addGroup, addPerformer, assignGroup, updateGroup } from "../index";

function withBrassTriangle() {
  let s = createEmptyShow("t");
  s = addPerformer(s, "set-1", { x: 30, y: 20 }, "p1");
  s = addPerformer(s, "set-1", { x: 32, y: 20 }, "p2");
  s = addGroup(s, "Brass", "g1");
  s = updateGroup(s, "g1", { shape: "triangle" });
  return assignGroup(s, ["p1"], "g1");
}

describe("performerOutline", () => {
  it("lingkaran kosong; lainnya poligon tertutup di sekitar pusat", () => {
    expect(performerOutline("circle", 5)).toEqual([]);
    for (const sh of PERFORMER_SHAPES.filter((x) => x !== "circle")) {
      const pts = performerOutline(sh, 5);
      expect(pts.length).toBeGreaterThanOrEqual(3);
      const maxR = Math.max(...pts.map((p) => Math.hypot(p.x, p.y)));
      expect(maxR).toBeGreaterThan(3);
      expect(maxR).toBeLessThan(9);
    }
    expect(performerOutline("cross", 5)).toHaveLength(12);
  });
  it("skala linear terhadap jari-jari", () => {
    const a = performerOutline("diamond", 2);
    const b = performerOutline("diamond", 4);
    b.forEach((p, i) => expect(p.x).toBeCloseTo(a[i].x * 2));
  });
});

describe("shapeOfPerformer", () => {
  it("ikut grup; tanpa grup = lingkaran", () => {
    const s = withBrassTriangle();
    expect(shapeOfPerformer(s.performers[0], s.groups)).toBe("triangle");
    expect(shapeOfPerformer(s.performers[1], s.groups)).toBe("circle");
  });
});

describe("format v5", () => {
  it("round-trip menyimpan bentuk grup", () => {
    const s = withBrassTriangle();
    const back = parseShow(serializeShow(s));
    expect(back.groups[0].shape).toBe("triangle");
    expect(JSON.parse(serializeShow(s)).version).toBe(CURRENT_VERSION);
    expect(CURRENT_VERSION).toBeGreaterThanOrEqual(5);
  });
  it("file v4 lama tetap terbuka", () => {
    const s = createEmptyShow("lama");
    const text = JSON.stringify({ version: 4, show: s });
    expect(parseShow(text).name).toBe("lama");
  });
  it("bentuk tidak dikenal ditolak", () => {
    const s = withBrassTriangle();
    const bad = { ...s, groups: [{ ...s.groups[0], shape: "bintang" }] };
    expect(() => parseShow(JSON.stringify({ version: 5, show: bad }))).toThrow(/bentuk/);
  });
});

describe("PDF drill chart", () => {
  it("performer di grup segitiga digambar poligon, lainnya lingkaran", () => {
    const s = withBrassTriangle();
    const page = buildDrillChartPage({ show: s, paper: "A4", showGhost: false, performers: s.performers }, 0);
    const marks = page.items.filter((i) => i.tag === "performer");
    expect(marks.map((m) => m.kind)).toEqual(["polygon", "circle"]);
  });
});
