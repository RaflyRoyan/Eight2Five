import Konva from "konva";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Group, Layer, Rect, Stage } from "react-konva";
import { ShapeMark } from "./ShapeMark";
import { YARDS_PER_STEP, groupKey, shapeOfPerformer, snapToStep, type Point } from "../core";
import { PX_PER_YARD, fieldPixelSize, pxToYard, yardToPx } from "../render/coords";
import { selectCurrentSet, useEditor } from "../store/editor";
import { usePlayback } from "../store/slots/playback";
import { useViewport } from "../store/slots/viewport";
import { useUi } from "../store/ui";
import { useRegistry } from "../features/registry";
import { GridLayer } from "./GridLayer";
import { PropsLayer } from "./PropsLayer";
import { FieldLayer } from "./FieldLayer";
import { PERFORMER_RADIUS, PerformerNode, performerNodeId } from "./PerformerNode";

const MIN_SCALE = 0.2;
const MAX_SCALE = 8;

interface View {
  scale: number;
  x: number;
  y: number;
}

export function FieldCanvas() {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const [size, setSize] = useState({ w: 800, h: 500 });
  const [view, setView] = useState<View>({ scale: 1, x: 0, y: 0 });
  const [marquee, setMarquee] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
  const panRef = useRef<{ sx: number; sy: number; vx: number; vy: number } | null>(null);
  const spaceRef = useRef(false);

  const show = useEditor((s) => s.show);
  const current = useEditor(selectCurrentSet);
  const selection = useEditor((s) => s.selection);
  const tool = useUi((s) => s.tool);
  const grid = useUi((s) => s.grid);
  const hiddenGroups = useUi((s) => s.hiddenGroups);
  const lockedGroups = useUi((s) => s.lockedGroups);
  const layers = useRegistry((s) => s.canvasLayers);
  const overlays = useRegistry((s) => s.canvasOverlays);
  const locked = usePlayback((s) => s.status !== "stopped");
  const fitRequest = useUi((s) => s.fitRequest);
  const zoomRequest = useUi((s) => s.zoomRequest);

  const ft = show.field;
  const pointerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    useViewport.getState().set({ scale: view.scale, x: view.x, y: view.y, w: size.w, h: size.h });
  }, [view, size]);
  const idx = show.sets.findIndex((s) => s.id === current.id);
  const prev = idx > 0 ? show.sets[idx - 1] : null;

  const fit = (w = size.w, h = size.h) => {
    const f = fieldPixelSize(ft);
    const scale = Math.min((w - 40) / f.w, (h - 40) / f.h);
    setView({ scale, x: (w - f.w * scale) / 2, y: (h - f.h * scale) / 2 });
  };

  useEffect(() => {
    const el = containerRef.current!;
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      setSize({ w, h });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Fit saat pertama, saat diminta, atau jenis lapangan berubah.
  useEffect(() => {
    fit(containerRef.current!.clientWidth, containerRef.current!.clientHeight);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitRequest, ft]);

  useEffect(() => {
    if (!zoomRequest) return;
    zoomAt(size.w / 2, size.h / 2, zoomRequest.factor);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoomRequest]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === "Space" && !(e.target instanceof HTMLInputElement)) {
        spaceRef.current = true;
        e.preventDefault();
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === "Space") spaceRef.current = false;
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);

  function zoomAt(px: number, py: number, factor: number) {
    setView((v) => {
      const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, v.scale * factor));
      const k = scale / v.scale;
      return { scale, x: px - (px - v.x) * k, y: py - (py - v.y) * k };
    });
  }

  const onWheel = (e: Konva.KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();
    const p = stageRef.current!.getPointerPosition()!;
    zoomAt(p.x, p.y, e.evt.deltaY < 0 ? 1.1 : 1 / 1.1);
  };

  const worldPointer = () => stageRef.current!.getRelativePointerPosition()!;

  const onMouseDown = (e: Konva.KonvaEventObject<MouseEvent>) => {
    const stage = stageRef.current!;
    const isPan = e.evt.button === 1 || e.evt.button === 2 || spaceRef.current;
    if (isPan) {
      const p = stage.getPointerPosition()!;
      panRef.current = { sx: p.x, sy: p.y, vx: view.x, vy: view.y };
      return;
    }
    if (e.evt.button !== 0 || e.target !== stage) return;
    const w = worldPointer();
    if (tool === "add") {
      useEditor.getState().addPerformerAt(snapToStep(pxToYard(w, ft), useUi.getState().prefs.snapStep));
      return;
    }
    useEditor.getState().setSelection([]);
    setMarquee({ x1: w.x, y1: w.y, x2: w.x, y2: w.y });
  };

  const onMouseMove = () => {
    const stage = stageRef.current!;
    if (pointerRef.current) {
      const w = stage.getRelativePointerPosition();
      if (w) {
        const y = pxToYard(w, ft);
        pointerRef.current.textContent = `x ${y.x.toFixed(2)} yd (${(y.x / YARDS_PER_STEP).toFixed(1)} step) · y ${y.y.toFixed(2)} yd (${(y.y / YARDS_PER_STEP).toFixed(1)} step)`;
      }
    }
    if (panRef.current) {
      const p = stage.getPointerPosition()!;
      const s = panRef.current;
      setView((v) => ({ ...v, x: s.vx + (p.x - s.sx), y: s.vy + (p.y - s.sy) }));
    } else if (marquee) {
      const w = worldPointer();
      setMarquee({ ...marquee, x2: w.x, y2: w.y });
    }
  };

  const onMouseUp = () => {
    panRef.current = null;
    if (!marquee) return;
    const x0 = Math.min(marquee.x1, marquee.x2);
    const x1 = Math.max(marquee.x1, marquee.x2);
    const y0 = Math.min(marquee.y1, marquee.y2);
    const y1 = Math.max(marquee.y1, marquee.y2);
    const free = new Set(show.performers.filter((p) => !hiddenGroups.includes(groupKey(p)) && !lockedGroups.includes(groupKey(p))).map((p) => p.id));
    const ids = Object.entries(current.positions)
      .filter(([id, p]) => {
        if (!free.has(id)) return false;
        const q = yardToPx(p, ft);
        return q.x >= x0 && q.x <= x1 && q.y >= y0 && q.y <= y1;
      })
      .map(([id]) => id);
    useEditor.getState().setSelection(ids);
    setMarquee(null);
  };

  // Drag imperatif: node lain yang terseleksi digerakkan langsung di Konva (tanpa render React);
  // store di-commit sekali saat drag selesai → satu entri undo.
  const dragRef = useRef<{ ids: string[]; start: Map<string, Point>; origin: Point } | null>(null);
  const ftRef = useRef(ft);
  ftRef.current = ft;

  const onPerfDragStart = useCallback((id: string, node: Konva.Node) => {
    const st = useEditor.getState();
    const { lockedGroups: lk, hiddenGroups: hd } = useUi.getState();
    const frozen = new Set(st.show.performers.filter((p) => lk.includes(groupKey(p)) || hd.includes(groupKey(p))).map((p) => p.id));
    const ids = (st.selection.includes(id) ? st.selection : [id]).filter((i) => !frozen.has(i));
    const layer = node.getLayer()!;
    const start = new Map<string, Point>();
    for (const i of ids) {
      const n = layer.findOne(`#${performerNodeId(i)}`);
      if (n) start.set(i, { x: n.x(), y: n.y() });
    }
    dragRef.current = { ids, start, origin: { x: node.x(), y: node.y() } };
  }, []);

  const onPerfDragMove = useCallback((id: string, node: Konva.Node) => {
    const d = dragRef.current;
    if (!d) return;
    const snapStep = useUi.getState().prefs.snapStep;
    if (snapStep > 0) {
      // Performer yang ditarik menempel ke grid; yang lain mengikuti selisihnya, jadi jarak antar performer tetap.
      const q = yardToPx(snapToStep(pxToYard({ x: node.x(), y: node.y() }, ftRef.current), snapStep), ftRef.current);
      node.position(q);
    }
    const dx = node.x() - d.origin.x;
    const dy = node.y() - d.origin.y;
    const layer = node.getLayer()!;
    for (const i of d.ids) {
      if (i === id) continue;
      const s = d.start.get(i);
      if (s) layer.findOne(`#${performerNodeId(i)}`)?.position({ x: s.x + dx, y: s.y + dy });
    }
  }, []);

  const onPerfDragEnd = useCallback((_id: string, node: Konva.Node) => {
    const d = dragRef.current;
    dragRef.current = null;
    if (!d) return;
    const now = pxToYard({ x: node.x(), y: node.y() }, ftRef.current);
    const was = pxToYard(d.origin, ftRef.current);
    const delta = { x: now.x - was.x, y: now.y - was.y };
    if (delta.x === 0 && delta.y === 0) return; // klik tanpa geser: jangan kotori history
    useEditor.getState().moveSelected(Object.fromEntries(d.ids.map((i) => [i, delta])));
  }, []);

  const selectedSet = useMemo(() => new Set(selection), [selection]);
  const performers = show.performers.filter((p) => current.positions[p.id] && !hiddenGroups.includes(groupKey(p)));
  const ghosts = prev ? show.performers.filter((p) => prev.positions[p.id]) : [];
  const f = fieldPixelSize(ft);

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden bg-gray-900" onContextMenu={(e) => e.preventDefault()}>
      <Stage
        ref={stageRef}
        width={size.w}
        height={size.h}
        x={view.x}
        y={view.y}
        scaleX={view.scale}
        scaleY={view.scale}
        onWheel={onWheel}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={onMouseUp}
        onMouseLeave={onMouseUp}
        style={{ cursor: tool === "add" ? "crosshair" : spaceRef.current ? "grab" : "default" }}
      >
        <FieldLayer field={ft} />
        {grid && <GridLayer fieldType={ft} scale={view.scale} />}
        <Layer listening={false} opacity={0.3}>
          {ghosts.map((p) => {
            const q = yardToPx(prev!.positions[p.id], ft);
            return (
              <Group key={p.id} x={q.x} y={q.y}>
                <ShapeMark shape={shapeOfPerformer(p, show.groups)} radius={PERFORMER_RADIUS} stroke={p.color} strokeWidth={2} dash={[3, 2]} />
              </Group>
            );
          })}
        </Layer>
        <PropsLayer />
        <Layer visible={!locked}>
          {performers.map((p) => (
            <PerformerNode
              key={p.id}
              id={p.id}
              label={p.label}
              color={p.color}
              shape={shapeOfPerformer(p, show.groups)}
              x={yardToPx(current.positions[p.id], ft).x}
              y={yardToPx(current.positions[p.id], ft).y}
              selected={selectedSet.has(p.id)}
              draggable={!locked && !lockedGroups.includes(groupKey(p))}
              onDragStart={onPerfDragStart}
              onDragMove={onPerfDragMove}
              onDragEnd={onPerfDragEnd}
            />
          ))}
          {marquee && (
            <Rect
              x={Math.min(marquee.x1, marquee.x2)}
              y={Math.min(marquee.y1, marquee.y2)}
              width={Math.abs(marquee.x2 - marquee.x1)}
              height={Math.abs(marquee.y2 - marquee.y1)}
              fill="rgba(59,130,246,0.2)"
              stroke="#3b82f6"
              strokeWidth={1 / view.scale}
              listening={false}
            />
          )}
        </Layer>
        {layers.map((l) => (
          <l.component key={l.id} />
        ))}
      </Stage>
      {overlays.map((o) => (
        <o.component key={o.id} />
      ))}
      <div className="pointer-events-none absolute bottom-2 left-2 rounded bg-black/50 px-2 py-1 text-xs text-gray-300">
        {Math.round(view.scale * 100)}% · {PX_PER_YARD}px/yd · {f.w / PX_PER_YARD}×{(f.h / PX_PER_YARD).toFixed(1)} yd · scroll=zoom, Space/klik-kanan+drag=geser
        <div ref={pointerRef} className="text-sky-300" />
      </div>
    </div>
  );
}

