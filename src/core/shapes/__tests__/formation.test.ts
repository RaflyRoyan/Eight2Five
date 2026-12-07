import { describe, expect, it } from "vitest";
import { FORMATION_VERSION, createFormation, parseFormation, placeFormation, renameFormation, serializeFormation } from "..";
import { centroid } from "../geometry";
import { deepFreeze, makePositions, pts } from "./helpers";

const meta = { id: "f-1", name: "  Wedge  ", createdAt: "2026-01-01T00:00:00.000Z" };

describe("formasi: buat & tempatkan", () => {
  for (const n of [1, 2, 3, 10]) {
    it(`simpan lalu tempatkan ulang (${n} performer): bentuk sama, centroid di titik target`, () => {
      const { positions, ids } = makePositions(n);
      deepFreeze(positions);
      const f = createFormation(positions, ids, meta)!;
      expect(f.name).toBe("Wedge");
      expect(f.offsets).toHaveLength(n);
      const at = { x: 60, y: 26 };
      const r = placeFormation(positions, ids, f, at);
      expect(r.mismatch).toBe(false);
      expect(r.placed).toBe(n);
      const c = centroid(pts(r.positions, ids));
      expect(c.x).toBeCloseTo(at.x, 9);
      expect(c.y).toBeCloseTo(at.y, 9);
      const orig = centroid(pts(positions, ids));
      for (const id of ids) {
        expect(r.positions[id].x - at.x).toBeCloseTo(positions[id].x - orig.x, 9);
        expect(r.positions[id].y - at.y).toBeCloseTo(positions[id].y - orig.y, 9);
      }
      expect(r.positions.other).toEqual({ x: 1, y: 2 });
    });
  }
  it("seleksi kosong tidak menghasilkan formasi", () => {
    const { positions } = makePositions(3);
    expect(createFormation(positions, [], meta)).toBeNull();
  });
  it("jumlah tidak sama: tempatkan sebagian, mismatch=true; urutan dipertahankan", () => {
    const { positions, ids } = makePositions(10);
    const f = createFormation(positions, ids.slice(0, 3), meta)!;
    const r = placeFormation(positions, ids, f, { x: 0, y: 0 });
    expect(r.mismatch).toBe(true);
    expect(r.placed).toBe(3);
    expect(r.positions.p5).toEqual(positions.p5);
    const none = placeFormation(positions, [], f, { x: 0, y: 0 });
    expect(none.placed).toBe(0);
    expect(none.positions).toEqual(positions);
  });
  it("rename tidak menerima nama kosong", () => {
    const { positions, ids } = makePositions(2);
    const f = createFormation(positions, ids, meta)!;
    expect(renameFormation(f, " Baru ").name).toBe("Baru");
    expect(renameFormation(f, "   ").name).toBe("Wedge");
  });
});

describe("formasi: serialisasi", () => {
  it("round-trip", () => {
    const { positions, ids } = makePositions(10);
    const f = createFormation(positions, ids, meta)!;
    const res = parseFormation(serializeFormation(f));
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.formation).toEqual(f);
    expect(f.version).toBe(FORMATION_VERSION);
  });
  const bad: [string, string][] = [
    ["bukan JSON", "{oops"],
    ["kosong", ""],
    ["array", "[]"],
    ["null", "null"],
    ["tanpa versi", JSON.stringify({ id: "a", name: "x", offsets: [{ x: 0, y: 0 }] })],
    ["versi 0", JSON.stringify({ version: 0, id: "a", name: "x", offsets: [{ x: 0, y: 0 }] })],
    ["id berbahaya", JSON.stringify({ version: 1, id: "../x", name: "x", offsets: [{ x: 0, y: 0 }] })],
    ["nama kosong", JSON.stringify({ version: 1, id: "a", name: " ", offsets: [{ x: 0, y: 0 }] })],
    ["offsets bukan array", JSON.stringify({ version: 1, id: "a", name: "x", offsets: 3 })],
    ["offsets kosong", JSON.stringify({ version: 1, id: "a", name: "x", offsets: [] })],
    ["titik non-angka", JSON.stringify({ version: 1, id: "a", name: "x", offsets: [{ x: "1", y: 0 }] })],
    ["titik null", JSON.stringify({ version: 1, id: "a", name: "x", offsets: [null] })],
  ];
  for (const [label, text] of bad) {
    it(`menolak tanpa crash: ${label}`, () => {
      const r = parseFormation(text);
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error.length).toBeGreaterThan(5);
    });
  }
  it("versi lebih baru ditolak dengan pesan jelas", () => {
    const r = parseFormation(JSON.stringify({ version: 99, id: "a", name: "x", offsets: [{ x: 0, y: 0 }] }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain("versi 99");
  });
  it("createdAt hilang diterima (kosong)", () => {
    const r = parseFormation(JSON.stringify({ version: 1, id: "a", name: "x", offsets: [{ x: 1, y: 2 }] }));
    expect(r.ok && r.formation.createdAt).toBe("");
  });
  it("NaN/Infinity (serialize jadi null) ditolak", () => {
    const r = parseFormation(JSON.stringify({ version: 1, id: "a", name: "x", offsets: [{ x: NaN, y: Infinity }] }));
    expect(r.ok).toBe(false);
  });
});
