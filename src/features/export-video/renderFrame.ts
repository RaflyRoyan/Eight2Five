/**
 * Render frame OFFLINE langsung dari data Show ke canvas 2D (bukan Konva, bukan screenshot DOM).
 * Context 2D dan pembuatan canvas diinjeksi agar bisa diuji dengan context palsu.
 */
import { safeColor } from "../../core/export-data/chart";
import { FOOTBALL, GOAL_LINE_LEFT, hashYards } from "../../core/field";
import type { Show } from "../../core/model";
import { createTempoMap } from "../../core/tempo";
import {
  computeVideoLayout,
  sceneForFrame,
  yardToPixel,
  type VideoFramePlan,
  type VideoJobOptions,
  type VideoLayout,
} from "../../core/video";
import { gridLines, type GridLevel } from "../../core/grid";
import { fieldBounds } from "../../core/field";
import { guideLines } from "../../core/guides";
import { propCorners, propSize } from "../../core/props";
import { performerOutline, shapeOfPerformer } from "../../core/performerShape";
import type { FrameRenderer } from "./ports";

/** Subset CanvasRenderingContext2D yang dipakai renderer. */
export interface Ctx2D {
  fillStyle: unknown;
  strokeStyle: unknown;
  lineWidth: number;
  globalAlpha: number;
  font: string;
  textAlign: string;
  textBaseline: string;
  fillRect(x: number, y: number, w: number, h: number): void;
  strokeRect(x: number, y: number, w: number, h: number): void;
  beginPath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  closePath(): void;
  stroke(): void;
  arc(x: number, y: number, r: number, a0: number, a1: number): void;
  fill(): void;
  fillText(text: string, x: number, y: number): void;
  drawImage(image: unknown, dx: number, dy: number): void;
}

export interface CanvasHandle {
  canvas: unknown;
  ctx: Ctx2D;
}

export type CanvasFactory = (width: number, height: number) => CanvasHandle;

const C = {
  bg: "#101418",
  grass: "#2f6b3a",
  endZone: "#285a31",
  line: "rgba(255,255,255,0.55)",
  major: "rgba(255,255,255,0.85)",
  hash: "rgba(255,255,255,0.7)",
  number: "rgba(255,255,255,0.5)",
  boundary: "#ffffff",
  area: "rgba(251,191,36,0.9)",
  areaSoft: "rgba(251,191,36,0.5)",
  text: "#f2f2f2",
  muted: "#b8c0c8",
  label: "#ffffff",
};

const GRID_STYLE: Record<GridLevel, { color: string; width: number }> = {
  minor: { color: "rgba(255,255,255,0.12)", width: 1 },
  medium: { color: "rgba(255,255,255,0.22)", width: 1 },
  major: { color: "rgba(255,255,255,0.34)", width: 1 },
};

const FONT = "system-ui, Segoe UI, Arial, sans-serif";

/** Lapangan (statis) digambar sekali ke canvas latar, lalu di-drawImage tiap frame. */
export function drawField(ctx: Ctx2D, l: VideoLayout, show: Pick<Show, "field" | "hashStandard">, showGrid = false): void {
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, l.width, l.height);
  const tl = yardToPixel(l, { x: 0, y: l.fieldH });
  const w = l.fieldW * l.scale;
  const h = l.fieldH * l.scale;
  ctx.fillStyle = C.grass;
  ctx.fillRect(tl.x, tl.y, w, h);
  const line = (x1: number, y1: number, x2: number, y2: number, width: number, color: string) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };
  const drawGrid = () => {
    for (const g of gridLines(show.field)) {
      const a = g.axis === "x" ? yardToPixel(l, { x: g.at, y: 0 }) : yardToPixel(l, { x: 0, y: g.at });
      const b = g.axis === "x" ? yardToPixel(l, { x: g.at, y: l.fieldH }) : yardToPixel(l, { x: l.fieldW, y: g.at });
      line(a.x, a.y, b.x, b.y, GRID_STYLE[g.level].width, GRID_STYLE[g.level].color);
    }
  };
  if (show.field.kind === "football") {
    ctx.fillStyle = C.endZone;
    for (const x0 of [0, 110]) {
      const p = yardToPixel(l, { x: x0, y: l.fieldH });
      ctx.fillRect(p.x, p.y, 10 * l.scale, h);
    }
    if (showGrid) drawGrid();
    const hy = hashYards(show.hashStandard);
    const fontPx = Math.max(10, Math.round(l.scale * 2.2));
    ctx.font = `bold ${fontPx}px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let k = 0; k <= 20; k++) {
      const x = GOAL_LINE_LEFT + k * 5;
      const a = yardToPixel(l, { x, y: 0 });
      const b = yardToPixel(l, { x, y: FOOTBALL.height });
      const major = k % 2 === 0;
      line(a.x, a.y, b.x, b.y, major ? 2 : 1, major ? C.major : C.line);
      if (major && k >= 2 && k <= 18) {
        ctx.fillStyle = C.number;
        const label = String(Math.min(k * 5, 100 - k * 5));
        for (const y of [6, FOOTBALL.height - 6]) {
          const p = yardToPixel(l, { x, y });
          ctx.fillText(label, p.x, p.y);
        }
      }
    }
    const tick = Math.max(2, l.scale * 0.3);
    for (let x = GOAL_LINE_LEFT; x <= GOAL_LINE_LEFT + 100; x++) {
      for (const y of [hy.front, hy.back]) {
        const p = yardToPixel(l, { x, y });
        line(p.x, p.y - tick, p.x, p.y + tick, 1, C.hash);
      }
    }
  } else {
    if (showGrid) drawGrid();
    if (show.field.kind === "indoor") {
      for (let x = 5; x < l.fieldW; x += 5) {
        const a = yardToPixel(l, { x, y: 0 });
        const b = yardToPixel(l, { x, y: l.fieldH });
        line(a.x, a.y, b.x, b.y, 1, C.line);
      }
    }
  }
  // Area tim (disorot) dan garis panduan A/B/C.
  const area = fieldBounds(show.field);
  if (show.field.teamArea) {
    const p = yardToPixel(l, { x: area.x, y: area.y + area.height });
    ctx.fillStyle = "rgba(255,255,255,0.07)";
    ctx.fillRect(p.x, p.y, area.width * l.scale, area.height * l.scale);
    const q = yardToPixel(l, { x: area.x + area.width, y: area.y });
    line(p.x, p.y, q.x, p.y, 2, C.area);
    line(p.x, q.y, q.x, q.y, 2, C.area);
    line(p.x, p.y, p.x, q.y, 2, C.area);
    line(q.x, p.y, q.x, q.y, 2, C.area);
  }
  const gl = guideLines(show.field);
  if (gl.length > 0) {
    const gFont = Math.max(10, Math.round(l.scale * 1.6));
    ctx.font = `bold ${gFont}px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const g of gl) {
      const a = yardToPixel(l, { x: g.x, y: area.y });
      const z = yardToPixel(l, { x: g.x, y: area.y + area.height });
      line(a.x, a.y, z.x, z.y, g.side === "center" ? 2 : 1, g.side === "center" ? C.area : C.areaSoft);
      ctx.fillStyle = C.area;
      ctx.fillText(g.label, z.x, z.y - gFont);
      ctx.fillText(g.label, a.x, a.y + gFont);
    }
  }
  ctx.strokeStyle = C.boundary;
  ctx.lineWidth = 2;
  ctx.strokeRect(tl.x, tl.y, w, h);
}

export interface RendererInit {
  show: Show;
  plan: VideoFramePlan;
  options: Pick<VideoJobOptions, "showLabels" | "showCounts" | "showSetName"> & { showGrid?: boolean };
  width: number;
  height: number;
  createCanvas: CanvasFactory;
}

export function createFrameRenderer(init: RendererInit): FrameRenderer {
  const { show, plan, options, width, height } = init;
  const layout = computeVideoLayout(width, height, show.field);
  const tempo = createTempoMap(show);
  const main = init.createCanvas(width, height);
  const bg = init.createCanvas(width, height);
  drawField(bg.ctx, layout, show, options.showGrid ?? false);
  const ctx = main.ctx;
  const radius = Math.max(4, layout.scale * 0.5);
  const labelPx = Math.max(10, Math.round(layout.scale * 1.1));
  const titlePx = Math.max(14, Math.round(layout.headerHeight * 0.36));
  const subPx = Math.max(11, Math.round(layout.headerHeight * 0.27));
  const margin = Math.round(height * 0.025);

  return {
    canvas: main.canvas,
    render(frame) {
      const scene = sceneForFrame(show, tempo, plan, frame);
      ctx.drawImage(bg.canvas, 0, 0);

      // Properti (di bawah performer): poligon berotasi atau lingkaran, transparan.
      for (const prop of show.props) {
        const at = scene.props[prop.id];
        if (!at) continue;
        const col = safeColor(prop.color, "#7c6fd0");
        ctx.fillStyle = col;
        ctx.strokeStyle = col;
        ctx.lineWidth = 2;
        ctx.beginPath();
        if (prop.shape === "circle") {
          const c = yardToPixel(layout, at);
          ctx.arc(c.x, c.y, (propSize(prop).width / 2) * layout.scale, 0, Math.PI * 2);
        } else {
          propCorners(prop, at).map((q) => yardToPixel(layout, q)).forEach((q, i) => (i === 0 ? ctx.moveTo(q.x, q.y) : ctx.lineTo(q.x, q.y)));
          ctx.closePath();
        }
        ctx.globalAlpha = 0.4;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.stroke();
      }
      if (options.showLabels) {
        ctx.font = `bold ${labelPx}px ${FONT}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = C.label;
        for (const prop of show.props) {
          const at = scene.props[prop.id];
          if (at) {
            const c = yardToPixel(layout, at);
            ctx.fillText(prop.label, c.x, c.y);
          }
        }
      }

      // Performer (urut show.performers; yang tanpa posisi dilewati).
      ctx.lineWidth = Math.max(1, radius * 0.18);
      for (const p of show.performers) {
        const pos = scene.positions[p.id];
        if (!pos) continue;
        const px = yardToPixel(layout, pos);
        ctx.fillStyle = safeColor(p.color);
        ctx.strokeStyle = "#000000";
        ctx.beginPath();
        const outline = performerOutline(shapeOfPerformer(p, show.groups), radius);
        if (outline.length === 0) ctx.arc(px.x, px.y, radius, 0, Math.PI * 2);
        else {
          outline.forEach((q, i) => (i === 0 ? ctx.moveTo(px.x + q.x, px.y + q.y) : ctx.lineTo(px.x + q.x, px.y + q.y)));
          ctx.closePath();
        }
        ctx.fill();
        ctx.stroke();
      }
      if (options.showLabels) {
        ctx.font = `bold ${labelPx}px ${FONT}`;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillStyle = C.label;
        for (const p of show.performers) {
          const pos = scene.positions[p.id];
          if (!pos) continue;
          const px = yardToPixel(layout, pos);
          ctx.fillText(p.label, px.x + radius + 2, px.y);
        }
      }

      // Header: nama show + set (kiri), count + birama/ketukan (kanan).
      ctx.textBaseline = "alphabetic";
      ctx.textAlign = "left";
      ctx.font = `bold ${titlePx}px ${FONT}`;
      ctx.fillStyle = C.text;
      ctx.fillText(show.name, margin, margin + titlePx);
      if (options.showSetName && scene.overlay.setName !== null) {
        ctx.font = `${subPx}px ${FONT}`;
        ctx.fillStyle = C.muted;
        ctx.fillText(scene.overlay.setName, margin, margin + titlePx + subPx + 4);
      }
      if (options.showCounts) {
        ctx.textAlign = "right";
        ctx.font = `bold ${titlePx}px ${FONT}`;
        ctx.fillStyle = C.text;
        ctx.fillText(scene.overlay.countLabel, width - margin, margin + titlePx);
        ctx.font = `${subPx}px ${FONT}`;
        ctx.fillStyle = C.muted;
        ctx.fillText(scene.overlay.barBeatLabel, width - margin, margin + titlePx + subPx + 4);
      }
    },
  };
}

/** Canvas nyata: OffscreenCanvas bila ada, kalau tidak <canvas> tersembunyi. */
export const createDomCanvas: CanvasFactory = (width, height) => {
  const canvas: OffscreenCanvas | HTMLCanvasElement =
    typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(width, height) : Object.assign(document.createElement("canvas"), { width, height });
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Context canvas 2D tidak tersedia.");
  return { canvas, ctx: ctx as unknown as Ctx2D };
};
