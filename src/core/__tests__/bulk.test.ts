import { describe, expect, it } from "vitest";
import { MAX_BULK, addPerformersAt, bulkPoints, normalizeBulk } from "../bulk";
import { addGroup } from "../roster";
import type { Show } from "../model";

const base = (): Show => ({
  name: "t", tempo: 120, timeSignature: { beats: 4, unit: 4 }, tempoMap: [], rehearsalMarks: [],
  field: { kind: "football", unit: "yd", width: 120, height: 53.333, teamArea: null, guides: [] } as unknown as Show["field"],
  hashStandard: "highschool", performers: [], groups: [], props: [],
  sets: [
    { id: "s1", name: "A", startCount: 0, durationCounts: 8, positions: {} },
    { id: "s2", name: "B", startCount: 8, durationCounts: 8, positions: {} },
  ],
  audio: null, validation: { minDistanceYards: 1, minStepsToFive: 6, checkBounds: true },
});

describe("bulkPoints", () => {
  it("garis: N titik merata antara dua ujung", () => {
    const pts = bulkPoints({ kind: "line", count: 5, rows: 1, cols: 1 }, { start: { x: 10, y: 20 }, end: { x: 18, y: 20 } });
    expect(pts).toHaveLength(5);
    expect(pts[0]).toEqual({ x: 10, y: 20 });
    expect(pts[4].x).toBeCloseTo(18);
    expect(pts[2].x).toBeCloseTo(14);
  });
  it("lingkaran: N titik berjarak sama dari pusat", () => {
    const pts = bulkPoints({ kind: "circle", count: 8, rows: 1, cols: 1 }, { start: { x: 30, y: 20 }, end: { x: 34, y: 20 } });
    expect(pts).toHaveLength(8);
    for (const p of pts) expect(Math.hypot(p.x - 30, p.y - 20)).toBeCloseTo(4);
  });
  it("blok: baris x kolom", () => {
    const pts = bulkPoints({ kind: "block", count: 0, rows: 3, cols: 4 }, { start: { x: 0, y: 0 }, end: { x: 6, y: 4 } });
    expect(pts).toHaveLength(12);
  });
  it("jumlah dibatasi 25", () => {
    expect(bulkPoints({ kind: "line", count: 99, rows: 1, cols: 1 }, { start: { x: 0, y: 0 }, end: { x: 30, y: 0 } })).toHaveLength(MAX_BULK);
    expect(normalizeBulk({ kind: "block", count: 0, rows: 6, cols: 9 })).toMatchObject({ rows: 6, cols: 4, count: 24 });
  });
});

describe("addPerformersAt", () => {
  it("membuat performer berlabel berurutan di set aktif dan sesudahnya, bukan sebelumnya", () => {
    const pts = [{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 1 }];
    const { show, ids } = addPerformersAt(base(), "s2", pts);
    expect(show.performers.map((p) => p.label)).toEqual(["1", "2", "3"]);
    expect(ids).toHaveLength(3);
    expect(Object.keys(show.sets[0].positions)).toHaveLength(0);
    expect(Object.keys(show.sets[1].positions)).toHaveLength(3);
  });
  it("langsung masuk grup", () => {
    const s0 = addGroup(base(), "Brass");
    const gid = s0.groups[0].id;
    const color = s0.groups[0].color;
    const { show } = addPerformersAt(s0, "s1", [{ x: 1, y: 1 }, { x: 2, y: 1 }], gid);
    expect(show.performers.every((p) => p.groupId === gid && p.color === color)).toBe(true);
  });
});
