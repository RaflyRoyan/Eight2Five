import type { ExportOptions } from "../contracts";
import type { Show } from "../model";
import { buildDrillChartPage } from "./chart";
import { buildDotBook } from "./dotbook";
import { buildDotBookPage, dotBookPageCount, groupRowsByPerformer } from "./dotBookPages";
import { assertValidExportOptions, selectedSetIndices } from "./options";
import { PAGE_MARGIN, PAPER_POINTS, type PageModel } from "./pageModel";
import { buildProductionSheetPages } from "./productionSheet";

export interface ExportPlan {
  pageCount: number;
  /** Bangun halaman ke-i (0-based) secara malas; footer "Halaman i / N" sudah termasuk. */
  getPage(i: number): PageModel;
}

function noticePage(show: Show, options: ExportOptions): PageModel {
  const { width, height } = PAPER_POINTS[options.paper];
  return {
    width,
    height,
    kind: "notice",
    items: [
      { kind: "text", x: PAGE_MARGIN, y: PAGE_MARGIN + 14, text: show.name, size: 14, bold: true, color: "#111111" },
      { kind: "text", x: PAGE_MARGIN, y: PAGE_MARGIN + 40, text: "Tidak ada data untuk diekspor (show tanpa set atau tanpa performer).", size: 11, color: "#666666" },
    ],
  };
}

/**
 * Rencana halaman. Urutan binder: SEMUA drill chart (urut set) lalu SEMUA dot book (satu bagian per performer, mulai halaman baru).
 * Dot book: tiap performer mulai di halaman baru; bila baris melebihi kapasitas halaman, lanjut ke halaman berikutnya (tidak ada baris hilang).
 * Show kosong / hasil kosong: satu halaman pemberitahuan (PDF tanpa halaman tidak valid di banyak viewer).
 */
export function createExportPlan(show: Show, options: ExportOptions): ExportPlan {
  assertValidExportOptions(show, options);
  const thunks: Array<() => PageModel> = [];
  const wanted = options.performerIds ? new Set(options.performerIds) : null;
  const performers = show.performers.filter((p) => !wanted || wanted.has(p.id));

  if (options.kind === "drill-chart" || options.kind === "binder") {
    for (const i of selectedSetIndices(show, options)) {
      if (show.sets.length === 0) break;
      thunks.push(() => buildDrillChartPage({ show, paper: options.paper, showGhost: options.showGhost, showGrid: options.showGrid, performers }, i));
    }
  }
  if (options.kind === "dot-book" || options.kind === "binder") {
    const groups = groupRowsByPerformer(show, buildDotBook(show, options));
    for (const g of groups) {
      const n = dotBookPageCount(options.paper, g.rows.length);
      for (let k = 0; k < n; k++) thunks.push(() => buildDotBookPage(show, options.paper, g, k));
    }
  }
  if (options.kind === "production-sheet" && show.sets.length > 0) {
    const pages = buildProductionSheetPages(show, options.paper);
    pages.forEach((p) => thunks.push(() => p));
  }
  if (thunks.length === 0) thunks.push(() => noticePage(show, options));

  const total = thunks.length;
  return {
    pageCount: total,
    getPage(i) {
      const page = thunks[i]();
      page.items.push({
        kind: "text",
        x: page.width - PAGE_MARGIN,
        y: page.height - PAGE_MARGIN + 6,
        text: `Halaman ${i + 1} / ${total}`,
        size: 8,
        align: "right",
        color: "#666666",
        tag: "footer",
      });
      return page;
    },
  };
}

export function buildExportPages(show: Show, options: ExportOptions): PageModel[] {
  const plan = createExportPlan(show, options);
  return Array.from({ length: plan.pageCount }, (_, i) => plan.getPage(i));
}
