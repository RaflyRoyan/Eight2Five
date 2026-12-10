import { Layer, Line } from "react-konva";
import { getFieldSpec } from "../../core";
import { yardToPx } from "../../render/coords";
import { useEditor } from "../../store/editor";
import { useGuides } from "../../store/slots/guides";

const OVER = 40; // px melewati tepi lapangan

/** Garis panduan dari penggaris. Tidak menangkap event, jadi tidak mengganggu seleksi/drag performer. */
export function GuidesLayer() {
  const guides = useGuides((s) => s.guides);
  const ft = useEditor((s) => s.show.field);
  if (guides.length === 0) return null;
  const spec = getFieldSpec(ft);
  return (
    <Layer listening={false}>
      {guides.map((g) => {
        const a = yardToPx(g.axis === "x" ? { x: g.at, y: 0 } : { x: 0, y: g.at }, ft);
        const b = yardToPx(g.axis === "x" ? { x: g.at, y: spec.height } : { x: spec.width, y: g.at }, ft);
        const pts = g.axis === "x" ? [a.x, a.y + OVER, b.x, b.y - OVER] : [a.x - OVER, a.y, b.x + OVER, b.y];
        return <Line key={g.id} points={pts} stroke="#22d3ee" strokeWidth={1} strokeScaleEnabled={false} dash={[6, 4]} />;
      })}
    </Layer>
  );
}
