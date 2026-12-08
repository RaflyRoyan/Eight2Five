import type { PaperSize } from "../contracts";
import type { Show } from "../model";
import { createTempoMap, displayCount } from "../tempo";
import { estimateTextWidth, fitText, PAGE_MARGIN, PAPER_POINTS, type PageModel, type Primitive } from "./pageModel";

export interface ProductionRow {
  index: number;
  setName: string;
  /** Count pertama dan terakhir, tampilan 1-based (D15). */
  firstCount: number;
  lastCount: number;
  bar: number;
  beat: number;
  bpm: number;
  /** Detik dari awal show sampai set dimulai. */
  startSeconds: number;
  performers: number;
  notes: string;
}

/** Satu baris per set: rentang count, posisi birama/ketukan, tempo, waktu, jumlah performer, catatan. */
export function buildProductionRows(show: Show): ProductionRow[] {
  const grid = createTempoMap(show);
  return show.sets.map((s, index) => {
    const bb = grid.barBeatAt(s.startCount);
    return {
      index,
      setName: s.name,
      firstCount: displayCount(s.startCount),
      lastCount: s.startCount + s.durationCounts,
      bar: bb.bar,
      beat: bb.beat,
      bpm: grid.bpmAt(s.startCount),
      startSeconds: grid.countToSeconds(s.startCount),
      performers: Object.keys(s.positions).length,
      notes: (s.notes ?? "").trim(),
    };
  });
}

export function formatClock(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

/** Pecah teks per kata ke baris dengan lebar perkiraan <= maxWidth; baris yang melebihi maxLines dipotong dengan "...". Baris kosong dipertahankan. */
export function wrapText(text: string, maxWidth: number, size: number, maxLines: number): string[] {
  const lines: string[] = [];
  for (const para of text.split(/\r?\n/)) {
    let cur = "";
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = cur ? `${cur} ${word}` : word;
      if (estimateTextWidth(next, size) <= maxWidth || !cur) cur = next;
      else {
        lines.push(cur);
        cur = word;
      }
    }
    lines.push(cur);
  }
  if (lines.length <= maxLines) return lines.map((l) => fitText(l, maxWidth, size));
  const kept = lines.slice(0, maxLines);
  kept[maxLines - 1] = fitText(kept[maxLines - 1] + "...", maxWidth, size);
  return kept.map((l) => fitText(l, maxWidth, size));
}

const SIZE = 8;
const LINE_H = 10;
const ROW_PAD = 4;
const MAX_NOTE_LINES = 4;
const HEAD_H = 56;

/** Lembar produksi: tabel semua set (dibagi ke beberapa halaman bila perlu). Tag "prod-row", "prod-note". */
export function buildProductionSheetPages(show: Show, paper: PaperSize): PageModel[] {
  const { width, height } = PAPER_POINTS[paper];
  const rows = buildProductionRows(show);
  const tableW = width - 2 * PAGE_MARGIN;
  const cols = [
    { title: "Set", w: 90 },
    { title: "Count", w: 70 },
    { title: "Birama", w: 70 },
    { title: "BPM", w: 40 },
    { title: "Waktu", w: 45 },
    { title: "Perf.", w: 35 },
  ];
  const fixed = cols.reduce((a, c) => a + c.w, 0);
  const noteW = Math.max(60, tableW - fixed - 8);
  const bottom = height - PAGE_MARGIN - 16;

  // Bagi baris ke halaman menurut tinggi (dihitung dari jumlah baris catatan).
  const heights = rows.map((r) => ROW_PAD * 2 + LINE_H * Math.max(1, r.notes ? wrapText(r.notes, noteW, SIZE, MAX_NOTE_LINES).length : 1));
  const pagesRows: ProductionRow[][] = [[]];
  let used = PAGE_MARGIN + HEAD_H;
  rows.forEach((r, i) => {
    if (used + heights[i] > bottom && pagesRows[pagesRows.length - 1].length > 0) {
      pagesRows.push([]);
      used = PAGE_MARGIN + HEAD_H;
    }
    pagesRows[pagesRows.length - 1].push(r);
    used += heights[i];
  });

  return pagesRows.map((pr) => {
    const items: Primitive[] = [];
    items.push({ kind: "text", x: PAGE_MARGIN, y: PAGE_MARGIN + 14, text: show.name, size: 14, bold: true, color: "#111111", tag: "header-show" });
    items.push({ kind: "text", x: width - PAGE_MARGIN, y: PAGE_MARGIN + 14, text: "Lembar Produksi", size: 10, align: "right", color: "#666666" });
    const total = rows.length ? Math.max(...rows.map((r) => r.lastCount)) : 0;
    items.push({ kind: "text", x: PAGE_MARGIN, y: PAGE_MARGIN + 30, text: `${rows.length} set, ${show.performers.length} performer, ${total} count`, size: 9, color: "#666666" });
    let x = PAGE_MARGIN;
    const headY = PAGE_MARGIN + HEAD_H - 8;
    for (const c of cols) {
      items.push({ kind: "text", x: x + 2, y: headY, text: c.title, size: SIZE, bold: true, color: "#111111" });
      x += c.w;
    }
    items.push({ kind: "text", x: x + 2, y: headY, text: "Catatan", size: SIZE, bold: true, color: "#111111" });
    items.push({ kind: "line", x1: PAGE_MARGIN, y1: headY + 4, x2: PAGE_MARGIN + tableW, y2: headY + 4, width: 0.8, color: "#111111" });

    let y = PAGE_MARGIN + HEAD_H;
    for (const r of pr) {
      const noteLines = r.notes ? wrapText(r.notes, noteW, SIZE, MAX_NOTE_LINES) : [];
      const h = ROW_PAD * 2 + LINE_H * Math.max(1, noteLines.length);
      const base = y + ROW_PAD + SIZE;
      const cells = [r.setName, `${r.firstCount}-${r.lastCount}`, `${r.bar}:${r.beat}`, String(r.bpm), formatClock(r.startSeconds), String(r.performers)];
      let cx = PAGE_MARGIN;
      cells.forEach((text, i) => {
        items.push({ kind: "text", x: cx + 2, y: base, text: fitText(text, cols[i].w - 4, SIZE), size: SIZE, color: "#111111", tag: "prod-row" });
        cx += cols[i].w;
      });
      noteLines.forEach((line, li) => items.push({ kind: "text", x: cx + 2, y: base + li * LINE_H, text: line, size: SIZE, color: "#333333", tag: "prod-note" }));
      y += h;
      items.push({ kind: "line", x1: PAGE_MARGIN, y1: y, x2: PAGE_MARGIN + tableW, y2: y, width: 0.3, color: "#bbbbbb" });
    }
    return { width, height, kind: "production-sheet", items, meta: undefined } as PageModel;
  });
}
