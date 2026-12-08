import { Circle, Layer, Line } from "react-konva";
import { sketchOutline } from "../../core/sketch";
import { yardToPx } from "../../render/coords";
import { selectCurrentSet, useEditor } from "../../store/editor";

/** Sketsa (garis bantu) set aktif: putus-putus, tidak menerima event dan tidak ikut export. */
export function SketchLayer() {
  const sketches = useEditor((s) => selectCurrentSet(s).sketches);
  const ft = useEditor((s) => s.show.field);
  if (!sketches || sketches.length === 0) return null;
  return (
    <Layer listening={false}>
      {sketches.map((sk) => {
        const pts = sketchOutline(sk).flatMap((p) => {
          const q = yardToPx(p, ft);
          return [q.x, q.y];
        });
        return (
          <Line key={sk.id} points={pts} stroke="#22d3ee" strokeWidth={1.5} dash={[7, 4]} opacity={0.9} />
        );
      })}
      {sketches.map((sk) => {
        const c = yardToPx(sk.points[0], ft);
        return <Circle key={`${sk.id}-a`} x={c.x} y={c.y} radius={2.5} fill="#22d3ee" />;
      })}
    </Layer>
  );
}
