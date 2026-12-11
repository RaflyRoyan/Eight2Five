import Konva from "konva";
import { useCallback, useEffect, useRef, useState } from "react";
import { Circle, Label, Layer, Line, Rect, Tag, Text } from "react-konva";
import { formatMeasurement, measureBetween } from "../../core/measure";
import { bulkPoints } from "../../core/bulk";
import type { Point } from "../../core/model";
import { placeFormation, shapeFromGesture, snapPoint, type Gesture } from "../../core/shapes";
import { PERFORMER_RADIUS } from "../../components/PerformerNode";
import { fieldPixelSize, pxToYard, yardToPx } from "../../render/coords";
import { useEditor } from "../../store/editor";
import { isEditingLocked } from "../../store/slots/playback";
import { useUi } from "../../store/ui";
import { activeSelection, applyToSelection } from "./apply";
import { snapOptions, useToolStore } from "./toolStore";

const MIN_FREEHAND_STEP_YD = 0.3;

interface Preview {
  dots: Point[]; // px
  guide: number[]; // px, flat
}

/**
 * Layer Konva alat bentuk. Rect transparan penangkap event hanya dirender saat alat aktif, jadi seleksi/drag
 * normal tidak terganggu. Pan (klik kanan/tengah/Space) tetap ditangani Stage karena kita hanya memproses tombol kiri.
 */
export function ShapeLayer() {
  const active = useToolStore((s) => s.active);
  const ft = useEditor((s) => s.show.field);
  const uiTool = useUi((s) => s.tool);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [measured, setMeasured] = useState<{ a: Point; b: Point; scale: number } | null>(null);
  const gestureRef = useRef<Gesture | null>(null);
  const spaceRef = useRef(false);

  const cancel = useCallback(() => {
    gestureRef.current = null;
    setPreview(null);
  }, []);

  // "+ Performer" aktif → lepas alat bentuk agar tidak saling tindih.
  useEffect(() => {
    if (uiTool === "add" && useToolStore.getState().active) useToolStore.getState().setActive(null);
  }, [uiTool]);

  // Ganti/matikan alat di tengah gestur → batalkan.
  useEffect(() => {
    setMeasured(null);
    return cancel;
  }, [active, cancel]);

  useEffect(() => {
    if (!active) return;
    const key = (e: KeyboardEvent) => {
      if (e.code === "Space") spaceRef.current = e.type === "keydown";
      if (e.type === "keydown" && e.key === "Escape") {
        if (gestureRef.current) cancel();
        else if (measured) setMeasured(null);
        else useToolStore.getState().setActive(null);
      }
    };
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", key);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
    };
  }, [active, cancel, measured]);

  const toYard = (stage: Konva.Stage, snap: boolean): Point | null => {
    const w = stage.getRelativePointerPosition();
    if (!w) return null;
    const p = pxToYard(w, ft);
    if (!snap) return p;
    const st = useToolStore.getState();
    return snapPoint(p, snapOptions(st.snap, useEditor.getState().show.hashStandard), ft);
  };

  const refreshPreview = (g: Gesture, tool: Exclude<typeof active, null | "place">) => {
    const settings = useToolStore.getState().settings;
    if (tool === "measure") {
      setPreview({ dots: [], guide: [] });
      return;
    }
    if (tool === "checkpoint") {
      setPreview({ dots: [], guide: (g.path ?? [g.start, g.end]).flatMap((p) => { const q = yardToPx(p, ft); return [q.x, q.y]; }) });
      return;
    }
    if (tool === "bulk") {
      setPreview({
        dots: bulkPoints(useToolStore.getState().bulk, g).map((p) => yardToPx(p, ft)),
        guide: [g.start, g.end].flatMap((p) => { const q = yardToPx(p, ft); return [q.x, q.y]; }),
      });
      return;
    }
    if (tool === "sketch") {
      const pts = settings.sketchKind === "free" && g.path ? g.path : [g.start, g.end];
      setPreview({ dots: [], guide: pts.flatMap((p) => { const q = yardToPx(p, ft); return [q.x, q.y]; }) });
      return;
    }
    const { ids, positions } = activeSelection();
    const after = shapeFromGesture(tool, positions, ids, g, settings);
    const guidePts = tool === "freehand" && g.path ? g.path : [g.start, g.end];
    setPreview({
      dots: ids.map((id) => yardToPx(after[id], ft)),
      guide: guidePts.flatMap((p) => {
        const q = yardToPx(p, ft);
        return [q.x, q.y];
      }),
    });
  };

  const finish = useCallback(() => {
    const g = gestureRef.current;
    const tool = useToolStore.getState().active;
    gestureRef.current = null;
    setPreview(null);
    if (!g || !tool || tool === "place") return;
    const settings = useToolStore.getState().settings;
    if (tool === "bulk") {
      const st = useToolStore.getState();
      useEditor.getState().addPerformersAt(bulkPoints(st.bulk, g), st.bulkGroupId);
      return;
    }
    if (tool === "checkpoint") {
      // Klik = satu titik singgah; tarik = gambar seluruh jalur.
      const path = g.path ?? [];
      const len = path.slice(1).reduce((n, p, i) => n + Math.hypot(p.x - path[i].x, p.y - path[i].y), 0);
      if (len < 1.5) useEditor.getState().addCheckpoint(g.start);
      else useEditor.getState().drawCheckpointPath(path);
      return;
    }
    if (tool === "measure") return; // hasil ukur tetap tampil sampai Esc / ganti alat
    if (tool === "sketch") {
      const pts = settings.sketchKind === "free" && g.path ? g.path : [g.start, g.end];
      useEditor.getState().addSketch(settings.sketchKind, pts);
      return;
    }
    applyToSelection((positions, ids) => shapeFromGesture(tool, positions, ids, g, settings));
  }, []);

  // mouseup di luar kanvas tetap menyelesaikan gestur.
  useEffect(() => {
    if (!active) return;
    window.addEventListener("mouseup", finish);
    return () => window.removeEventListener("mouseup", finish);
  }, [active, finish]);

  if (!active) return null;

  const onDown = (e: Konva.KonvaEventObject<MouseEvent>) => {
    if (e.evt.button !== 0 || spaceRef.current || isEditingLocked()) return;
    const stage = e.target.getStage()!;
    const st = useToolStore.getState();
    const p = toYard(stage, active !== "place" && active !== "measure");
    if (!p) return;
    if (active === "place") {
      const f = st.pendingFormation;
      const { ids, positions } = activeSelection();
      if (!f) return;
      if (ids.length === 0) {
        st.setNotice("Pilih performer dulu, lalu klik titik tujuan formasi.");
        return;
      }
      const at = snapPoint(p, snapOptions(st.snap, useEditor.getState().show.hashStandard), ft);
      const res = placeFormation(positions, ids, f, at);
      applyToSelection(() => res.positions);
      st.setNotice(res.mismatch ? `Jumlah tidak sama: formasi ${f.offsets.length} titik, terpilih ${ids.length} performer. Diletakkan ${res.placed}.` : null);
      return;
    }
    e.cancelBubble = true;
    gestureRef.current = { start: p, end: p, path: [p] };
  };

  const onMove = (e: Konva.KonvaEventObject<MouseEvent>) => {
    const g = gestureRef.current;
    if (!g || active === "place") return;
    const stage = e.target.getStage()!;
    const p = toYard(stage, active !== "measure");
    if (!p) return;
    g.end = p;
    if (active === "measure") setMeasured({ a: g.start, b: p, scale: stage.scaleX() });
    if (active === "freehand" || active === "checkpoint" || (active === "sketch" && useToolStore.getState().settings.sketchKind === "free")) {
      const last = g.path![g.path!.length - 1];
      if (Math.hypot(p.x - last.x, p.y - last.y) >= MIN_FREEHAND_STEP_YD) g.path!.push(p);
    }
    refreshPreview(g, active);
  };

  const f = fieldPixelSize(ft);
  const M = 2000; // margin world px agar drag di luar lapangan tetap tertangkap
  return (
    <Layer>
      <Rect x={-M} y={-M} width={f.w + 2 * M} height={f.h + 2 * M} fill="rgba(0,0,0,0.001)" onMouseDown={onDown} onMouseMove={onMove} />
      {measured && (() => {
        const a = yardToPx(measured.a, ft);
        const b = yardToPx(measured.b, ft);
        const k = 1 / measured.scale;
        return (
          <>
            <Line points={[a.x, a.y, b.x, b.y]} stroke="#facc15" strokeWidth={1.5} strokeScaleEnabled={false} listening={false} />
            <Circle x={a.x} y={a.y} radius={3 * k} fill="#facc15" listening={false} />
            <Circle x={b.x} y={b.y} radius={3 * k} fill="#facc15" listening={false} />
            <Label x={(a.x + b.x) / 2} y={(a.y + b.y) / 2 - 10 * k} listening={false}>
              <Tag fill="rgba(17,24,39,0.9)" cornerRadius={3 * k} />
              <Text text={formatMeasurement(measureBetween(measured.a, measured.b))} fontSize={12 * k} padding={4 * k} fill="#fde68a" />
            </Label>
          </>
        );
      })()}
      {preview && (
        <>
          <Line points={preview.guide} stroke="#60a5fa" strokeWidth={1.5} dash={[6, 4]} listening={false} />
          {preview.dots.map((d, i) => (
            <Circle key={i} x={d.x} y={d.y} radius={PERFORMER_RADIUS} fill="rgba(96,165,250,0.35)" stroke="#60a5fa" strokeWidth={1.5} listening={false} />
          ))}
        </>
      )}
    </Layer>
  );
}
