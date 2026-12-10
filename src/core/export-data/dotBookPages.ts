import type { DotBookRow, PaperSize } from "../contracts";
import type { Performer, Show } from "../model";
import { formatStepsToFive } from "./dotbook";
import { PAGE_MARGIN, PAPER_POINTS, fitText, type PageModel, type Primitive } from "./pageModel";

const TITLE_BLOCK_H = 46;
const TABLE_HEADER_H = 16;
const ROW_H = 22;
const FOOTER_H = 26;
const FONT = 7.5;

/** Proporsi lebar kolom (jumlah 1). */
const COLS = [
  { key: "set", title: "Set", frac: 0.1 },
  { key: "count", title: "Count", frac: 0.1 },
  { key: "coord", title: "X, Y (yd)", frac: 0.14 },
  { key: "notation", title: "Notasi", frac: 0.38 },
  { key: "n5", title: "N to 5", frac: 0.08 },
  { key: "dir", title: "Arah gerak", frac: 0.2 },
] as const;

export function dotBookRowsPerPage(paper: PaperSize): number {
  const { height } = PAPER_POINTS[paper];
  return Math.max(1, Math.floor((height - 2 * PAGE_MARGIN - TITLE_BLOCK_H - TABLE_HEADER_H - FOOTER_H) / ROW_H));
}

export interface PerformerRows {
  performer: Performer;
  rows: DotBookRow[];
}

/** Kelompokkan baris per performer mengikuti urutan show.performers; performer tanpa baris dilewati. */
export function groupRowsByPerformer(show: Show, rows: DotBookRow[]): PerformerRows[] {
  const by = new Map<string, DotBookRow[]>();
  for (const r of rows) {
    const list = by.get(r.performerId);
    if (list) list.push(r);
    else by.set(r.performerId, [r]);
  }
  const out: PerformerRows[] = [];
  for (const p of show.performers) {
    const list = by.get(p.id);
    if (list?.length) out.push({ performer: p, rows: list });
  }
  return out;
}

export function dotBookPageCount(paper: PaperSize, rowCount: number): number {
  return Math.max(1, Math.ceil(rowCount / dotBookRowsPerPage(paper)));
}

/** Halaman ke-`pageIndex` (0-based) untuk satu performer. */
export function buildDotBookPage(show: Show, paper: PaperSize, group: PerformerRows, pageIndex: number): PageModel {
  const { width, height } = PAPER_POINTS[paper];
  const per = dotBookRowsPerPage(paper);
  const total = dotBookPageCount(paper, group.rows.length);
  const rows = group.rows.slice(pageIndex * per, (pageIndex + 1) * per);
  const items: Primitive[] = [];
  const tableW = width - 2 * PAGE_MARGIN;

  items.push({ kind: "text", x: PAGE_MARGIN, y: PAGE_MARGIN + 14, text: show.name, size: 14, bold: true, color: "#111111", tag: "header-show" });
  items.push({ kind: "text", x: width - PAGE_MARGIN, y: PAGE_MARGIN + 14, text: "Dot Book", size: 10, align: "right", color: "#666666" });
  const inst = group.performer.instrument ? ` (${group.performer.instrument})` : "";
  const cont = total > 1 ? `  -  bagian ${pageIndex + 1}/${total}` : "";
  items.push({ kind: "text", x: PAGE_MARGIN, y: PAGE_MARGIN + 32, text: `Performer ${group.performer.label}${group.performer.name ? ` - ${group.performer.name}` : ""}${inst}${cont}`, size: 11, bold: true, color: "#111111", tag: "header-performer" });

  let y = PAGE_MARGIN + TITLE_BLOCK_H;
  const colX: number[] = [];
  let acc = PAGE_MARGIN;
  for (const c of COLS) {
    colX.push(acc);
    acc += c.frac * tableW;
  }
  items.push({ kind: "rect", x: PAGE_MARGIN, y, w: tableW, h: TABLE_HEADER_H, fill: "#222222" });
  COLS.forEach((c, i) => items.push({ kind: "text", x: colX[i] + 3, y: y + 11, text: c.title, size: 8, bold: true, color: "#ffffff" }));
  y += TABLE_HEADER_H;

  rows.forEach((r, ri) => {
    if (ri % 2 === 1) items.push({ kind: "rect", x: PAGE_MARGIN, y, w: tableW, h: ROW_H, fill: "#f0f0f0" });
    const w = (i: number) => COLS[i].frac * tableW - 6;
    const cells: string[][] = [
      [r.setName],
      r.checkpoint ? [`tiba count ${r.startCount}`, `(${r.durationCounts} ct)`] : [`${r.startCount}-${r.startCount + r.durationCounts - 1}`, `(${r.durationCounts} ct)`],
      [`${r.coordinates.x.toFixed(2)}, ${r.coordinates.y.toFixed(2)}`],
      [r.notation.x, r.notation.y],
      [formatStepsToFive(r.stepsToFive) || "-"],
      [r.direction ?? "-"],
    ];
    cells.forEach((lines, ci) => {
      lines.forEach((t, li) => {
        const twoLines = lines.length > 1;
        const base = twoLines ? y + 9 + li * 9 : y + 14;
        items.push({ kind: "text", x: colX[ci] + 3, y: base, text: fitText(t, w(ci), FONT), size: FONT, color: "#111111", tag: `cell-${COLS[ci].key}` });
      });
    });
    y += ROW_H;
  });
  items.push({ kind: "line", x1: PAGE_MARGIN, y1: y, x2: PAGE_MARGIN + tableW, y2: y, width: 0.5, color: "#999999" });
  return { width, height, kind: "dot-book", items, meta: { performerId: group.performer.id } };
}
