import { Circle, Group, Layer, Line, Text } from "react-konva";
import { cleanCheckpoints, legsOf, snapToStep, transitionOf, waypointsOf } from "../../core";
import { yardToPx, pxToYard } from "../../render/coords";
import { useEditor } from "../../store/editor";
import { usePlayback } from "../../store/slots/playback";
import { useUi } from "../../store/ui";

const R = 5.5;

/**
 * Jalur transisi set aktif → set berikutnya untuk performer terpilih. Tarik lingkaran kosong di tengah garis untuk
 * membelokkan jalur (semua performer terpilih ikut berbelok); tarik penanda untuk memindah; klik dua kali = hapus.
 * Angka di penanda = count di lagu. Titik tahan (diam) tidak punya penanda; diatur di panel.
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
  const snap = (e: { target: { x(): number; y(): number } }) => snapToStep(pxToYard({ x: e.target.x(), y: e.target.y() }, ft), useUi.getState().prefs.snapStep);

  return (
    <Layer>
      {selection.map((pid, si) => {
        const a = t.from.positions[pid];
        const b = t.to.positions[pid];
        const perf = byId.get(pid);
        if (!a || !b || !perf) return null;
        const w = waypointsOf(a, b, t.from.durationCounts, t.from.checkpoints?.[pid]);
        const cps = cleanCheckpoints(t.from.checkpoints?.[pid], t.from.durationCounts).filter((c) => !c.hold);
        const color = perf.color;
        const pts = w.flatMap((p) => {
          const q = yardToPx(p, ft);
          return [q.x, q.y];
        });
        const dest = yardToPx(b, ft);
        return (
          <Group key={pid}>
            <Line points={pts} stroke={color} strokeWidth={1.5} strokeScaleEnabled={false} dash={[6, 4]} listening={false} opacity={0.9} />
            <Circle x={dest.x} y={dest.y} radius={R + 2} stroke={color} strokeWidth={1.5} strokeScaleEnabled={false} dash={[2, 2]} listening={false} />
            {si === 0 &&
              legsOf(w).map((leg) => {
                if (Math.hypot(leg.to.x - leg.from.x, leg.to.y - leg.from.y) < 0.5) return null;
                const m = yardToPx({ x: (leg.from.x + leg.to.x) / 2, y: (leg.from.y + leg.to.y) / 2 }, ft);
                return (
                  <Circle
                    key={`h${leg.index}`}
                    x={m.x}
                    y={m.y}
                    radius={R - 1}
                    stroke="#ffffff"
                    fill="#00000066"
                    strokeWidth={1.5}
                    strokeScaleEnabled={false}
                    draggable
                    onMouseDown={(e) => {
                      e.cancelBubble = true;
                    }}
                    onDragEnd={(e) => {
                      const y = snap(e);
                      e.target.position(m);
                      useEditor.getState().addCheckpoint(y);
                    }}
                  />
                );
              })}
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
                    const y = snap(e);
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
