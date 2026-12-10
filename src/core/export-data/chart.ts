import type { PaperSize } from "../contracts";
import { FOOTBALL, GOAL_LINE_LEFT, fieldBounds, fieldKind, getFieldSpec, hashYards, type FieldRef } from "../field";
import { guideLines } from "../guides";
import { propCorners, propSize } from "../props";
import type { DrillSet, HashStandard, Performer, PerformerShape, Point, Show } from "../model";
import { performerOutline, shapeOfPerformer } from "../performerShape";
import { legsOf, waypointsOf } from "../checkpoints";
import { gridLines, type GridLevel } from "../grid";
import { PAGE_MARGIN, PAPER_POINTS, fitText, type PageModel, type Primitive } from "./pageModel";

export interface FieldLayout {
  pageW: number;
  pageH: number;
  /** point per yard */
  scale: number;
  /** pojok kiri-atas lapangan di halaman */
  originX: number;
  originY: number;
  /** ukuran lapangan (yard) */
  fieldW: number;
  fieldH: number;
}

const HEADER_H = 40;
const FOOTER_H = 34;

/** Lapangan diskalakan agar muat area di antara header dan footer, tengah horizontal. */
export function computeFieldLayout(paper: PaperSize, fieldType: FieldRef): FieldLayout {
  const { width: pageW, height: pageH } = PAPER_POINTS[paper];
  const { width: fieldW, height: fieldH } = getFieldSpec(fieldType);
  const availW = pageW - 2 * PAGE_MARGIN;
  const availH = pageH - PAGE_MARGIN - HEADER_H - FOOTER_H;
  const scale = Math.min(availW / fieldW, availH / fieldH);
  return {
    pageW,
    pageH,
    scale,
    originX: (pageW - fieldW * scale) / 2,
    originY: PAGE_MARGIN + HEADER_H + (availH - fieldH * scale) / 2,
    fieldW,
    fieldH,
  };
}

/** Yard -> halaman. y=0 (sideline depan) berada di BAWAH lapangan (penonton di bawah), x=0 di kiri. */
export function yardToPage(l: FieldLayout, p: Point): Point {
  return { x: l.originX + p.x * l.scale, y: l.originY + (l.fieldH - p.y) * l.scale };
}

const C = {
  grass: "#f4f8f0",
  endZone: "#e4ece0",
  line: "#9aa59a",
  major: "#7d887d",
  hash: "#9aa59a",
  number: "#8a948a",
  text: "#111111",
  muted: "#666666",
  border: "#333333",
};

const GRID_STYLE: Record<GridLevel, { color: string; width: number }> = {
  minor: { color: "#d3dbd0", width: 0.2 },
  medium: { color: "#bcc6b9", width: 0.3 },
  major: { color: "#a9b4a6", width: 0.4 },
};

/** Grid 8-to-5 di bawah garis yard/hash. Tag "grid". */
function drawGrid(items: Primitive[], l: FieldLayout, fieldType: FieldRef): void {
  for (const g of gridLines(fieldType)) {
    const a = g.axis === "x" ? yardToPage(l, { x: g.at, y: 0 }) : yardToPage(l, { x: 0, y: g.at });
    const b = g.axis === "x" ? yardToPage(l, { x: g.at, y: l.fieldH }) : yardToPage(l, { x: l.fieldW, y: g.at });
    items.push({ kind: "line", x1: a.x, y1: a.y, x2: b.x, y2: b.y, width: GRID_STYLE[g.level].width, color: GRID_STYLE[g.level].color, tag: "grid" });
  }
}

/** Area tim (disorot) dan garis panduan A/B/C, label di atas dan bawah. Tag "team-area" / "guide". */
function drawTeamOverlay(items: Primitive[], l: FieldLayout, field: FieldRef): void {
  if (typeof field === "string") return;
  const b = fieldBounds(field);
  if (field.teamArea) {
    const p = yardToPage(l, { x: b.x, y: b.y + b.height });
    items.push({ kind: "rect", x: p.x, y: p.y, w: b.width * l.scale, h: b.height * l.scale, fill: "#fde68a", stroke: "#b7791f", strokeWidth: 0.8, opacity: 0.35, tag: "team-area" });
  }
  for (const g of guideLines(field)) {
    const a = yardToPage(l, { x: g.x, y: b.y });
    const z = yardToPage(l, { x: g.x, y: b.y + b.height });
    const strong = g.side === "center";
    items.push({ kind: "line", x1: a.x, y1: a.y, x2: z.x, y2: z.y, width: strong ? 0.9 : 0.6, color: "#b7791f", dash: strong ? undefined : [4, 3], tag: "guide" });
    items.push({ kind: "text", x: z.x, y: z.y - 3, text: g.label, size: 9, bold: true, align: "center", color: "#8a5a10", tag: "guide-label" });
    items.push({ kind: "text", x: a.x, y: a.y + 10, text: g.label, size: 9, bold: true, align: "center", color: "#8a5a10", tag: "guide-label" });
  }
}

function drawField(items: Primitive[], l: FieldLayout, fieldType: FieldRef, hash: HashStandard, showGrid = false): void {
  const tl = yardToPage(l, { x: 0, y: l.fieldH });
  const w = l.fieldW * l.scale;
  const h = l.fieldH * l.scale;
  items.push({ kind: "rect", x: tl.x, y: tl.y, w, h, fill: C.grass, tag: "field" });
  if (showGrid) drawGrid(items, l, fieldType);
  if (fieldKind(fieldType) === "football") {
    for (const x0 of [0, 110]) {
      const p = yardToPage(l, { x: x0, y: l.fieldH });
      items.push({ kind: "rect", x: p.x, y: p.y, w: 10 * l.scale, h, fill: C.endZone, tag: "endzone" });
    }
    const hy = hashYards(hash);
    for (let k = 0; k <= 20; k++) {
      const x = GOAL_LINE_LEFT + k * 5;
      const a = yardToPage(l, { x, y: 0 });
      const b = yardToPage(l, { x, y: FOOTBALL.height });
      const major = k % 2 === 0;
      items.push({ kind: "line", x1: a.x, y1: a.y, x2: b.x, y2: b.y, width: major ? 0.8 : 0.5, color: major ? C.major : C.line, tag: "yardline" });
      if (major && k >= 2 && k <= 18) {
        const label = String(Math.min(k * 5, 100 - k * 5));
        const size = 9;
        for (const y of [6, FOOTBALL.height - 6]) {
          const p = yardToPage(l, { x, y });
          items.push({ kind: "text", x: p.x, y: p.y + size * 0.35, text: label, size, align: "center", color: C.number, tag: "yardnumber" });
        }
      }
    }
    // Hash: tick kecil tiap yard.
    for (let x = GOAL_LINE_LEFT; x <= GOAL_LINE_LEFT + 100; x++) {
      for (const y of [hy.front, hy.back]) {
        const p = yardToPage(l, { x, y });
        items.push({ kind: "line", x1: p.x, y1: p.y - 1.5, x2: p.x, y2: p.y + 1.5, width: 0.4, color: C.hash, tag: "hash" });
      }
    }
  } else if (fieldKind(fieldType) === "indoor") {
    for (let x = 5; x < l.fieldW; x += 5) {
      const a = yardToPage(l, { x, y: 0 });
      const b = yardToPage(l, { x, y: l.fieldH });
      items.push({ kind: "line", x1: a.x, y1: a.y, x2: b.x, y2: b.y, width: 0.4, color: C.line, tag: "yardline" });
    }
  }
  drawTeamOverlay(items, l, fieldType);
  items.push({ kind: "rect", x: tl.x, y: tl.y, w, h, stroke: C.border, strokeWidth: 1, tag: "boundary" });
}

/**
 * Latar lapangan statis (rumput, garis, angka, area tim, garis panduan, grid opsional) sebagai primitif dalam piksel
 * dengan skala `scale` px/yard, origin kiri-atas, y ke bawah. Dipakai viewer HTML; tampilannya sama dengan drill chart PDF.
 */
export function buildFieldBackground(show: Show, scale = 10, showGrid = true): { width: number; height: number; items: Primitive[] } {
  const { width: fieldW, height: fieldH } = getFieldSpec(show.field);
  const l: FieldLayout = { pageW: fieldW * scale, pageH: fieldH * scale, scale, originX: 0, originY: 0, fieldW, fieldH };
  const items: Primitive[] = [];
  drawField(items, l, show.field, show.hashStandard, showGrid);
  return { width: l.pageW, height: l.pageH, items };
}

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
export const safeColor = (c: string | undefined, fallback = "#444444"): string => (c && HEX.test(c) ? c : fallback);

export interface DrillChartContext {
  show: Show;
  paper: PaperSize;
  showGhost: boolean;
  showGrid?: boolean;
  /** performer yang ditampilkan (urut) */
  performers: Performer[];
}

/** Titik performer: lingkaran atau poligon sesuai bentuk grup. */
function markPrimitive(shape: PerformerShape, at: { x: number; y: number }, r: number, style: { fill?: string; stroke?: string; strokeWidth?: number; opacity?: number; tag?: string }): Primitive {
  const outline = performerOutline(shape, r);
  if (outline.length === 0) return { kind: "circle", cx: at.x, cy: at.y, r, ...style };
  return { kind: "polygon", points: outline.map((q) => ({ x: at.x + q.x, y: at.y + q.y })), ...style };
}

/** Properti pada set ini: poligon (persegi panjang/persegi, berotasi) atau lingkaran, dengan label. Tag "prop" / "prop-label". */
function drawProps(items: Primitive[], l: FieldLayout, show: Show, set: DrillSet): void {
  for (const prop of show.props) {
    const at = set.propPlacements?.[prop.id];
    if (!at) continue;
    const col = safeColor(prop.color, "#7c6fd0");
    const c = yardToPage(l, at);
    if (prop.shape === "circle") {
      items.push({ kind: "circle", cx: c.x, cy: c.y, r: (propSize(prop).width / 2) * l.scale, fill: col, stroke: col, strokeWidth: 0.8, opacity: 0.4, tag: "prop" });
    } else {
      items.push({ kind: "polygon", points: propCorners(prop, at).map((q) => yardToPage(l, q)), fill: col, stroke: col, strokeWidth: 0.8, opacity: 0.4, tag: "prop" });
    }
    items.push({ kind: "text", x: c.x, y: c.y + 2, text: prop.label, size: 6, bold: true, align: "center", color: C.text, tag: "prop-label" });
  }
}

/** Satu halaman drill chart untuk set `setIndex`. */
export function buildDrillChartPage(ctx: DrillChartContext, setIndex: number): PageModel {
  const { show } = ctx;
  const set: DrillSet = show.sets[setIndex];
  const l = computeFieldLayout(ctx.paper, show.field);
  const items: Primitive[] = [];
  const first = set.startCount + 1;
  const last = set.startCount + set.durationCounts;
  items.push({ kind: "text", x: PAGE_MARGIN, y: PAGE_MARGIN + 14, text: show.name, size: 14, bold: true, color: C.text, tag: "header-show" });
  items.push({
    kind: "text",
    x: PAGE_MARGIN,
    y: PAGE_MARGIN + 30,
    text: `Set ${set.name}  -  Count ${first}-${last} (${set.durationCounts} counts)`,
    size: 10,
    color: C.muted,
    tag: "header-set",
  });
  if (set.notes?.trim()) {
    const note = set.notes.trim().replace(/\s+/g, " ");
    items.push({ kind: "text", x: PAGE_MARGIN, y: PAGE_MARGIN + 41, text: fitText(`Catatan: ${note}`, l.pageW - 2 * PAGE_MARGIN, 8), size: 8, color: C.muted, tag: "set-notes" });
  }
  items.push({ kind: "text", x: l.pageW - PAGE_MARGIN, y: PAGE_MARGIN + 14, text: "Drill Chart", size: 10, align: "right", color: C.muted });
  drawField(items, l, show.field, show.hashStandard, ctx.showGrid);

  drawProps(items, l, show, set);

  const r = Math.min(4, Math.max(2, l.scale * 0.45));
  const prev = setIndex > 0 ? show.sets[setIndex - 1] : null;
  if (ctx.showGhost && prev) {
    for (const p of ctx.performers) {
      const g = prev.positions[p.id];
      if (!g) continue;
      const col = safeColor(p.color);
      const gp = yardToPage(l, g);
      const cur = set.positions[p.id];
      const legs = cur ? legsOf(waypointsOf(g, cur, prev.durationCounts, prev.checkpoints?.[p.id])) : [];
      if (legs.length > 1) {
        // Jalur lewat checkpoint: garis putus per segmen, penanda kecil dan nomor count di tiap checkpoint.
        for (const leg of legs) {
          const a = yardToPage(l, leg.from);
          const b = yardToPage(l, leg.to);
          items.push({ kind: "line", x1: a.x, y1: a.y, x2: b.x, y2: b.y, width: 0.4, color: col, dash: [2, 2], opacity: 0.6, tag: "ghost-path" });
          if (!leg.last) {
            items.push({ kind: "circle", cx: b.x, cy: b.y, r: 1.1, fill: col, opacity: 0.8, tag: "checkpoint" });
            items.push({ kind: "text", x: b.x + 1.6, y: b.y - 1, text: String(prev.startCount + leg.startOffset + leg.counts + 1), size: 4, color: C.muted, tag: "checkpoint-count" });
          }
        }
      } else if (cur && Math.hypot(cur.x - g.x, cur.y - g.y) > 0.01) {
        const cp = yardToPage(l, cur);
        items.push({ kind: "line", x1: gp.x, y1: gp.y, x2: cp.x, y2: cp.y, width: 0.4, color: col, dash: [2, 2], opacity: 0.5, tag: "ghost-path" });
      }
      items.push(markPrimitive(shapeOfPerformer(p, show.groups), gp, r, { stroke: col, strokeWidth: 0.6, opacity: 0.35, tag: "ghost" }));
    }
  }
  for (const p of ctx.performers) {
    const pos = set.positions[p.id];
    if (!pos) continue;
    const pp = yardToPage(l, pos);
    items.push(markPrimitive(shapeOfPerformer(p, show.groups), pp, r, { fill: safeColor(p.color), stroke: "#000000", strokeWidth: 0.4, tag: "performer" }));
    items.push({ kind: "text", x: pp.x + r + 0.8, y: pp.y - r + 0.5, text: p.label, size: 5, color: C.text, tag: "performer-label" });
  }
  const legend = ctx.showGhost && prev ? "Titik berwarna = posisi set ini; lingkaran transparan + garis putus = posisi set sebelumnya" : "Y=0 (sideline depan) di bawah";
  items.push({ kind: "text", x: PAGE_MARGIN, y: l.pageH - PAGE_MARGIN - 8, text: legend, size: 7, color: C.muted, tag: "legend" });
  return { width: l.pageW, height: l.pageH, kind: "drill-chart", items, meta: { setIndex } };
}
