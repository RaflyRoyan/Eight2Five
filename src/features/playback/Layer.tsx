import type Konva from "konva";
import { useEffect, useRef } from "react";
import { Circle, Group, Layer, Text } from "react-konva";
import type { Positions } from "../../core/model";
import { PERFORMER_RADIUS } from "../../components/PerformerNode";
import { yardToPx } from "../../render/coords";
import { useEditor } from "../../store/editor";
import { usePlayback } from "../../store/slots/playback";
import { getPlaybackController } from "./controller";

/**
 * Layer Konva playback (D11): node dibuat sekali per performer lewat React (hanya saat daftar performer
 * berubah); posisi per frame diterapkan imperatif lewat `node.position()` + `layer.batchDraw()`.
 * Tidak ada state React/Zustand yang berubah per frame.
 */
export function PlaybackLayer() {
  const active = usePlayback((s) => s.status !== "stopped");
  const performers = useEditor((s) => s.show.performers);
  const fieldType = useEditor((s) => s.show.fieldType);
  const layerRef = useRef<Konva.Layer>(null);
  const nodes = useRef(new Map<string, Konva.Group>());

  useEffect(() => {
    if (!active) return;
    const controller = getPlaybackController();
    const apply = (positions: Positions) => {
      const layer = layerRef.current;
      if (!layer) return;
      for (const p of performers) {
        const node = nodes.current.get(p.id);
        if (!node) continue;
        const pos = positions[p.id];
        if (!pos) {
          node.visible(false);
          continue;
        }
        const px = yardToPx(pos, fieldType);
        node.visible(true);
        node.position(px);
      }
      layer.batchDraw();
    };
    const off = controller.subscribe(apply);
    controller.emitFrame();
    return off;
  }, [active, performers, fieldType]);

  return (
    <Layer ref={layerRef} listening={false} visible={active}>
      {performers.map((p) => (
        <Group
          key={p.id}
          visible={false}
          ref={(n) => {
            if (n) nodes.current.set(p.id, n);
            else nodes.current.delete(p.id);
          }}
        >
          <Circle radius={PERFORMER_RADIUS} fill={p.color} stroke="#111827" strokeWidth={1} />
          <Text
            text={p.label}
            x={-PERFORMER_RADIUS}
            y={-5}
            width={PERFORMER_RADIUS * 2}
            align="center"
            fontSize={9}
            fontStyle="bold"
            fill="#fff"
            listening={false}
          />
        </Group>
      ))}
    </Layer>
  );
}
