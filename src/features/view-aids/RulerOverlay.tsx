import { useEffect, useRef } from "react";
import { getFieldSpec, rulerLabel, rulerTicks, snapToStep } from "../../core";
import { PX_PER_YARD as P } from "../../render/coords";
import { useEditor } from "../../store/editor";
import { useGuides } from "../../store/slots/guides";
import { useViewport } from "../../store/slots/viewport";
import { newId } from "../../core/ops";
import { useUi } from "../../store/ui";

const R = 18; // tebal penggaris, px
const BG = "#1f2937";
const INK = "#9ca3af";

function setup(c: HTMLCanvasElement, w: number, h: number): CanvasRenderingContext2D | null {
  const dpr = window.devicePixelRatio || 1;
  c.width = Math.max(1, Math.round(w * dpr));
  c.height = Math.max(1, Math.round(h * dpr));
  c.style.width = `${w}px`;
  c.style.height = `${h}px`;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;
  ctx.lineWidth = 1;
  ctx.font = "9px sans-serif";
  return ctx;
}

/**
 * Penggaris di tepi atas (x dari sisi kiri lapangan) dan kiri (y dari sideline depan), dalam yard.
 * Tarik dari penggaris ke kanvas untuk membuat garis panduan (atas → garis horizontal, kiri → garis vertikal);
 * lepas kembali di atas penggaris untuk membatalkan. Garis panduan tidak disimpan di file.
 */
export function RulerOverlay() {
  const on = useUi((s) => s.prefs.rulers);
  const vp = useViewport();
  const ft = useEditor((s) => s.show.field);
  const rootRef = useRef<HTMLDivElement>(null);
  const topRef = useRef<HTMLCanvasElement>(null);
  const leftRef = useRef<HTMLCanvasElement>(null);
  const spec = getFieldSpec(ft);

  useEffect(() => {
    if (!on) return;
    const k = vp.scale * P; // px layar per yard
    const top = topRef.current;
    if (top) {
      const ctx = setup(top, vp.w, R);
      if (ctx) {
        const min = Math.max(0, -vp.x / k);
        const max = Math.min(spec.width, (vp.w - vp.x) / k);
        const { ticks } = rulerTicks(min, max, k);
        ctx.beginPath();
        for (const t of ticks) {
          const sx = vp.x + t.at * k + 0.5;
          ctx.moveTo(sx, R);
          ctx.lineTo(sx, t.major ? 4 : R - 5);
        }
        ctx.stroke();
        for (const t of ticks) if (t.major) ctx.fillText(rulerLabel(t.at), vp.x + t.at * k + 2, 10);
      }
    }
    const left = leftRef.current;
    if (left) {
      const ctx = setup(left, R, vp.h);
      if (ctx) {
        const min = Math.max(0, spec.height - (vp.h - vp.y) / k);
        const max = Math.min(spec.height, spec.height + vp.y / k);
        const { ticks } = rulerTicks(min, max, k);
        ctx.beginPath();
        for (const t of ticks) {
          const sy = vp.y + (spec.height - t.at) * k + 0.5;
          ctx.moveTo(R, sy);
          ctx.lineTo(t.major ? 4 : R - 5, sy);
        }
        ctx.stroke();
        ctx.save();
        for (const t of ticks) {
          if (!t.major) continue;
          ctx.save();
          ctx.translate(10, vp.y + (spec.height - t.at) * k - 2);
          ctx.rotate(-Math.PI / 2);
          ctx.fillText(rulerLabel(t.at), 0, 0);
          ctx.restore();
        }
        ctx.restore();
      }
    }
  }, [on, vp, spec.width, spec.height]);

  if (!on) return null;

  const startGuide = (axis: "x" | "y") => (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const root = rootRef.current;
    if (!root) return;
    const id = newId("guide");
    let added = false;
    const toYard = (ev: MouseEvent) => {
      const rect = root.getBoundingClientRect();
      const v = useViewport.getState();
      const k = v.scale * P;
      const sx = ev.clientX - rect.left;
      const sy = ev.clientY - rect.top;
      const raw = axis === "x" ? (sx - v.x) / k : spec.height - (sy - v.y) / k;
      const step = useUi.getState().prefs.snapStep;
      const snapped = step > 0 ? snapToStep({ x: raw, y: raw }, step).x : raw;
      return { at: snapped, overRuler: axis === "x" ? sx < R : sy < R };
    };
    const move = (ev: MouseEvent) => {
      const { at, overRuler } = toYard(ev);
      if (overRuler) {
        if (added) {
          useGuides.getState().remove(id);
          added = false;
        }
        return;
      }
      if (!added) {
        useGuides.getState().add({ id, axis, at });
        added = true;
      } else useGuides.getState().move(id, at);
    };
    const up = () => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
  };

  return (
    <div ref={rootRef} className="pointer-events-none absolute inset-0 z-10">
      <canvas ref={topRef} className="pointer-events-auto absolute left-0 top-0 cursor-row-resize" style={{ left: R }} onMouseDown={startGuide("y")} title="Tarik ke kanvas untuk garis panduan horizontal" />
      <canvas ref={leftRef} className="pointer-events-auto absolute left-0 cursor-col-resize" style={{ top: R }} onMouseDown={startGuide("x")} title="Tarik ke kanvas untuk garis panduan vertikal" />
      <div className="absolute left-0 top-0 bg-gray-800" style={{ width: R, height: R }} />
    </div>
  );
}
