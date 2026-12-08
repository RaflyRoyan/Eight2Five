/// <reference types="node" />
import { addProp, moveProp } from "../../../core/props";
import { presetField } from "../../../core/field";
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import type { ExportOptions } from "../../../core/contracts";
import { createExportPlan } from "../../../core/export-data";
import { DEFAULT_VALIDATION, type Show } from "../../../core/model";
import { ExportCancelledError, parseColor, renderPdf, toWinAnsiSafe } from "../renderPdf";

function demoShow(nPerf: number, nSets: number): Show {
  const performers = Array.from({ length: nPerf }, (_, i) => ({ id: `p${i}`, label: `${i + 1}`, instrument: "Snare", color: i % 2 ? "#e11d48" : "#2563eb" }));
  const sets = Array.from({ length: nSets }, (_, s) => ({
    id: `s${s}`,
    name: `${s + 1}`,
    startCount: s * 8,
    durationCounts: 8,
    positions: Object.fromEntries(performers.map((p, i) => [p.id, { x: 15 + ((i * 2 + s * 5) % 90), y: 8 + ((i * 3 + s * 2) % 38) }])),
  }));
  return {
    name: "Demo Show – Ünïcode ✓", tempo: 120, timeSignature: { beats: 4, unit: 4 }, tempoMap: [], rehearsalMarks: [], field: presetField("football"), props: [], groups: [],
    hashStandard: "college", performers, sets, audio: null, validation: DEFAULT_VALIDATION,
  };
}
const base: ExportOptions = { kind: "binder", paper: "A4", showGhost: true, stepPrecision: 0.5 };
const header = (b: Uint8Array) => new TextDecoder().decode(b.slice(0, 5));

describe("renderPdf", () => {
  it("binder: header %PDF dan jumlah halaman cocok; sampel ditulis ke folder sementara", async () => {
    const show = demoShow(12, 4);
    const plan = createExportPlan(show, base);
    const bytes = await renderPdf(plan, { title: show.name, yieldToUi: async () => {} });
    expect(header(bytes)).toBe("%PDF-");
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(plan.pageCount);
    expect(plan.pageCount).toBe(4 + 12); // 4 drill chart + 12 performer x 1 halaman
    const dir = join(tmpdir(), "drill-designer-export-pdf-samples");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "binder-a4.pdf"), bytes);
    for (const kind of ["drill-chart", "dot-book"] as const) {
      for (const paper of ["A4", "Letter"] as const) {
        const b = await renderPdf(createExportPlan(show, { ...base, kind, paper }), { yieldToUi: async () => {} });
        writeFileSync(join(dir, `${kind}-${paper}.pdf`), b);
        expect((await PDFDocument.load(b)).getPageCount()).toBeGreaterThan(0);
      }
    }
  });

  it("ukuran halaman Letter benar", async () => {
    const bytes = await renderPdf(createExportPlan(demoShow(2, 1), { ...base, kind: "drill-chart", paper: "Letter" }));
    const page = (await PDFDocument.load(bytes)).getPage(0);
    expect(page.getWidth()).toBe(792);
    expect(page.getHeight()).toBe(612);
  });

  it("show kosong dan performer 0 tidak crash", async () => {
    for (const show of [demoShow(0, 0), demoShow(0, 3), demoShow(3, 0)]) {
      for (const kind of ["drill-chart", "dot-book", "binder"] as const) {
        const bytes = await renderPdf(createExportPlan(show, { ...base, kind }), { yieldToUi: async () => {} });
        expect(header(bytes)).toBe("%PDF-");
        expect((await PDFDocument.load(bytes)).getPageCount()).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it("200 performer x 20 set: halaman = rencana, dot book tidak crash", async () => {
    const plan = createExportPlan(demoShow(200, 20), { ...base, kind: "dot-book" });
    const bytes = await renderPdf(plan, { yieldToUi: async () => {} });
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(plan.pageCount);
  }, 60_000);

  it("progres naik monoton ke 1 dan pembatalan melempar ExportCancelledError", async () => {
    const plan = createExportPlan(demoShow(3, 5), { ...base, kind: "drill-chart" });
    const seen: number[] = [];
    await renderPdf(plan, { onProgress: (p) => seen.push(p), yieldToUi: async () => {} });
    expect(seen).toHaveLength(5);
    expect(seen[4]).toBe(1);
    expect([...seen].sort((a, b) => a - b)).toEqual(seen);
    let n = 0;
    await expect(renderPdf(plan, { isCancelled: () => ++n > 2, yieldToUi: async () => {} })).rejects.toBeInstanceOf(ExportCancelledError);
  });

  it("yield ke UI dipanggil per halaman", async () => {
    let y = 0;
    await renderPdf(createExportPlan(demoShow(2, 3), { ...base, kind: "drill-chart" }), { yieldToUi: async () => void y++ });
    expect(y).toBe(3);
  });
});

describe("helper", () => {
  it("toWinAnsiSafe mengganti karakter tak didukung", () => {
    expect(toWinAnsiSafe("a – b ✓ é")).toBe("a - b ? é");
  });
  it("parseColor menerima #rgb/#rrggbb dan fallback", () => {
    expect(parseColor("#fff")).toEqual(parseColor("#ffffff"));
    expect(() => parseColor("bogus")).not.toThrow();
  });
});

describe("renderPdf dengan lapangan kustom, garis panduan, grid, dan properti", () => {
  it("menghasilkan PDF valid (polygon via drawSvgPath, rotasi, area tim)", async () => {
    let show = demoShow(6, 2);
    show = { ...show, field: { ...presetField("custom"), width: 60, height: 40, teamArea: { x: 10, y: 5, width: 40, height: 30 }, guides: { count: 3, spacing: 5 } } };
    show = { ...show, sets: show.sets.map((s) => ({ ...s, positions: Object.fromEntries(Object.entries(s.positions).map(([k, p]) => [k, { x: 12 + (p.x % 30), y: 8 + (p.y % 20) }])) })) };
    show = moveProp(addProp(addProp(show, "s0", show.field, "rect", "r"), "s0", show.field, "circle", "c"), "s1", "r", { rotation: 30 });
    const plan = createExportPlan(show, { ...base, kind: "drill-chart", showGrid: true });
    const bytes = await renderPdf(plan, { yieldToUi: async () => {} });
    expect(header(bytes)).toBe("%PDF-");
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(2);
    const polys = plan.getPage(0).items.filter((x) => x.kind === "polygon");
    expect(polys).toHaveLength(1);
    expect(plan.getPage(0).items.some((x) => x.tag === "guide")).toBe(true);
  });
});
