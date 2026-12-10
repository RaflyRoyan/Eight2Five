import { Circle, Group, Layer, Line, Text } from "react-konva";
import { cleanCheckpoints, snapToStep, transitionOf } from "../../core";
import { yardToPx, pxToYard } from "../../render/coords";
import { useEditor } from "../../store/editor";
import { usePlayback } from "../../store/slots/playback";
import { useUi } from "../../store/ui";

const R = 5.5;

/**
 * Jalur transisi set aktif → set berikutnya untuk performer terpilih: garis putus lewat checkpoint, cincin di tujuan,
 * dan penanda checkpoint yang bisa digeser (klik dua kali = hapus). Angka di penanda = count di lagu (1-based).
 */
export function CheckpointLayer() {
  const show = useEditor((s) => s.show);
  const setId = useEditor((s) => s.currentSetId);
  const selection = useEditor((s) => s.selection);
  const locked = usePlayback((s) => s.status !== "stopped");
  const t = transitionOf(show, setId);
  if (!t || locked || selection.length === 0) return null;
  const ft = show.field;
  const byId = new Map(show.performers.map((p) => [p.id, p]));

  return (
    <Layer>
      {selection.map((pid) => {
        const a = t.from.positions[pid];
        const b = t.to.positions[pid];
        const perf = byId.get(pid);
        if (!a || !b || !perf) return null;
        const cps = cleanCheckpoints(t.from.checkpoints?.[pid], t.from.durationCounts);
        const color = perf.color;
        const pts = [a, ...cps, b].flatMap((p) => {
          const q = yardToPx(p, ft);
          return [q.x, q.y];
        });
        const dest = yardToPx(b, ft);
        return (
          <Group key={pid}>
            <Line points={pts} stroke={color} strokeWidth={1.5} strokeScaleEnabled={false} dash={[6, 4]} listening={false} opacity={0.9} />
            <Circle x={dest.x} y={dest.y} radius={R + 2} stroke={color} strokeWidth={1.5} strokeScaleEnabled={false} dash={[2, 2]} listening={false} />
            {cps.map((c) => {
              const q = yardToPx(c, ft);
              return (
                <Group
                  key={c.id}
                  x={q.x}
                  y={q.y}
                  draggable
                  onMouseDown={(e) => {
                    e.cancelBubble = true;
                  }}
                  onDragEnd={(e) => {
                    const y = snapToStep(pxToYard({ x: e.target.x(), y: e.target.y() }, ft), useUi.getState().prefs.snapStep);
                    useEditor.getState().updateCheckpoint(pid, c.id, { x: y.x, y: y.y });
                  }}
                  onDblClick={() => useEditor.getState().removeCheckpoint(pid, c.id)}
                >
                  <Circle radius={R} fill={color} stroke="#ffffff" strokeWidth={1.5} strokeScaleEnabled={false} />
                  <Text text={String(t.from.startCount + c.count + 1)} x={R + 2} y={-5} fontSize={9} fontStyle="bold" fill="#e5e7eb" listening={false} />
                </Group>
              );
            })}
          </Group>
        );
      })}
    </Layer>
  );
}
