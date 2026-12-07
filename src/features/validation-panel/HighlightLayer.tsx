import { Circle, Layer, Line } from "react-konva";
import { yardToPx } from "../../render/coords";
import { useEditor } from "../../store/editor";
import { useValidation } from "../../store/slots/validation";

/** Sorotan isu terpilih di kanvas. Statis (hanya berubah saat pilihan berubah), jadi tidak melanggar D11. */
export function HighlightLayer() {
  const issue = useValidation((s) => (s.highlighted ? s.issues.find((i) => i.id === s.highlighted) ?? null : null));
  const fieldType = useEditor((s) => s.show.fieldType);
  const minDist = useEditor((s) => s.show.validation.minDistanceYards);
  if (!issue || issue.at.length === 0) return <Layer listening={false} />;
  const pts = issue.at.map((p) => yardToPx(p, fieldType));
  const stroke = issue.kind === "collision" ? "#f87171" : issue.kind === "out-of-bounds" ? "#e879f9" : issue.kind === "path-cross" ? "#38bdf8" : "#fbbf24";
  const r = issue.kind === "collision" ? Math.max(14, minDist * 10) : 14;
  return (
    <Layer listening={false}>
      {pts.length > 1 && issue.kind !== "collision" && (
        <Line points={pts.flatMap((p) => [p.x, p.y])} stroke={stroke} strokeWidth={2} dash={[6, 4]} />
      )}
      {pts.map((p, i) => (
        <Circle key={i} x={p.x} y={p.y} radius={r} stroke={stroke} strokeWidth={2.5} />
      ))}
    </Layer>
  );
}
