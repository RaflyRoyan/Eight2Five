import { describe, expect, it } from "vitest";
import { addPerformer, addGroup, assignGroup, createEmptyShow, parseCsv, updatePerformer } from "../index";
import { buildProductionRows, buildProductionSheetPages, coordinatesToCsv, createExportPlan, formatClock, wrapText } from "../export-data";

function show() {
  let s = createEmptyShow("Demo");
  s = addPerformer(s, "set-1", { x: 50, y: 20 }, "a");
  s = addPerformer(s, "set-1", { x: 55, y: 20 }, "b");
  s = addGroup(s, "Brass", "g1");
  s = assignGroup(updatePerformer(s, "a", { name: "Budi, S.", instrument: "Tuba" }), ["a"], "g1");
  s = {
    ...s,
    tempo: 120,
    sets: [
      { ...s.sets[0], notes: "Mulai dari tengah" },
      { id: "set-2", name: "Set 2", startCount: 8, durationCounts: 16, positions: { a: { x: 60, y: 30 }, b: { x: 55, y: 20 } } },
    ],
  };
  return s;
}

describe("lembar produksi", () => {
  it("baris: count 1-based, birama, waktu, performer, catatan", () => {
    const rows = buildProductionRows(show());
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ firstCount: 1, lastCount: 8, bar: 1, beat: 1, bpm: 120, performers: 2, notes: "Mulai dari tengah" });
    expect(rows[1]).toMatchObject({ firstCount: 9, lastCount: 24, bar: 3, beat: 1 });
    expect(rows[1].startSeconds).toBeCloseTo(4);
  });

  it("formatClock", () => {
    expect(formatClock(0)).toBe("0:00");
    expect(formatClock(125.4)).toBe("2:05");
  });

  it("wrapText membungkus dan memotong", () => {
    const lines = wrapText("satu dua tiga empat lima enam tujuh delapan sembilan sepuluh", 60, 8, 2);
    expect(lines.length).toBe(2);
    expect(lines[1].endsWith("...")).toBe(true);
    expect(wrapText("a\n\nb", 100, 8, 5)).toEqual(["a", "", "b"]);
  });

  it("halaman: banyak set dibagi ke beberapa halaman tanpa baris hilang", () => {
    const s = show();
    const many = { ...s, sets: Array.from({ length: 80 }, (_, i) => ({ ...s.sets[1], id: `s${i}`, name: `S${i}`, startCount: i * 8, notes: i % 7 === 0 ? "catatan panjang ".repeat(12) : "" })) };
    const pages = buildProductionSheetPages(many, "A4");
    expect(pages.length).toBeGreaterThan(1);
    const rowsSeen = pages.flatMap((p) => p.items.filter((i) => i.kind === "text" && i.tag === "prod-row" && i.x < 40));
    expect(rowsSeen).toHaveLength(80);
    for (const p of pages) for (const i of p.items) if (i.kind === "text") expect(i.y).toBeLessThan(p.height - 20);
  });

  it("export plan production-sheet menghasilkan halaman dan footer", () => {
    const plan = createExportPlan(show(), { kind: "production-sheet", paper: "A4", showGhost: false, stepPrecision: 0.5 });
    expect(plan.pageCount).toBe(1);
    const page = plan.getPage(0);
    expect(page.kind).toBe("production-sheet");
    expect(page.items.some((i) => i.kind === "text" && i.tag === "footer")).toBe(true);
  });

  it("drill chart memuat catatan set", () => {
    const plan = createExportPlan(show(), { kind: "drill-chart", paper: "A4", showGhost: false, stepPrecision: 0.5 });
    expect(plan.getPage(0).items.some((i) => i.kind === "text" && i.tag === "set-notes" && i.text.includes("Mulai dari tengah"))).toBe(true);
    expect(plan.getPage(1).items.some((i) => i.kind === "text" && i.tag === "set-notes")).toBe(false);
  });
});

describe("CSV koordinat", () => {
  it("satu baris per performer per set, di-escape, bisa dibaca ulang", () => {
    const csv = coordinatesToCsv(show(), { stepPrecision: 0.5 });
    const rows = parseCsv(csv);
    expect(rows[0][0]).toBe("kode");
    expect(rows).toHaveLength(1 + 4);
    const a1 = rows[1];
    expect(a1.slice(0, 5)).toEqual(["1", "Budi, S.", "Tuba", "Brass", "Set 1"]);
    expect(a1[5]).toBe("1");
    expect(a1[7]).toBe("50.000");
    const a2 = rows[2];
    expect(a2[4]).toBe("Set 2");
    expect(a2[10]).toMatch(/to 5$/);
    expect(rows[4][10]).toBe(""); // b tidak bergerak
  });

  it("rentang set dan performer dihormati", () => {
    const csv = coordinatesToCsv(show(), { stepPrecision: 1, setRange: [1, 1], performerIds: ["b"] });
    expect(parseCsv(csv)).toHaveLength(2);
  });
});
