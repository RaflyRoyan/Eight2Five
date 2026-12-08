import { useMemo } from "react";
import { Layer, Line } from "react-konva";
import { strideSegments, type StrideZone } from "../../core";
import { yardToPx } from "../../render/coords";
import { useEditor } from "../../store/editor";
import { usePlayback } from "../../store/slots/playback";
import { useUi } from "../../store/ui";

const COLORS: Record<StrideZone, string> = { ok: "#22c55e", warn: "#eab308", bad: "#ef4444" };

/**
 * Jalur dari set sebelumnya ke set aktif, diwarnai menurut N-to-5: hijau nyaman (>= 8), kuning sedang,
 * merah di bawah batas validasi (D43). Alat bantu tampilan; tidak disimpan dan tidak masuk export.
 */
export function StrideLayer() {
  const on = useUi((s) => s.strideZones);
  const playing = usePlayback((s) => s.status !== "stopped");
  const show = useEditor((s) => s.show);
  const currentId = useEditor((s) => s.currentSetId);
  const segments = useMemo(() => {
    if (!on) return [];
    return strideSegments(show, show.sets.findIndex((x) => x.id === currentId));
  }, [on, show, currentId]);
  if (!on || playing || segments.length === 0) return null;
  return (
    <Layer listening={false} opacity={0.85}>
      {segments.map((g) => {
        const a = yardToPx(g.from, show.field);
        const b = yardToPx(g.to, show.field);
        return <Line key={g.performerId} points={[a.x, a.y, b.x, b.y]} stroke={COLORS[g.zone]} strokeWidth={g.zone === "bad" ? 2.5 : 1.5} />;
      })}
    </Layer>
  );
}
