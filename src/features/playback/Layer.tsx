import type Konva from "konva";
import { useEffect, useRef } from "react";
import { Group, Layer, Text } from "react-konva";
import { shapeOfPerformer } from "../../core/performerShape";
import { ShapeMark } from "../../components/ShapeMark";
import type { Positions } from "../../core/model";
import { propsAt } from "../../core/props";
import { PropShapeNode } from "../../components/PropShapeNode";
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
  const props = useEditor((s) => s.show.props);
  const groups = useEditor((s) => s.show.groups);
  const fieldType = useEditor((s) => s.show.field);
  const layerRef = useRef<Konva.Layer>(null);
  const nodes = useRef(new Map<string, Konva.Group>());
  const propNodes = useRef(new Map<string, Konva.Group>());

  useEffect(() => {
    if (!active) return;
    const controller = getPlaybackController();
    const apply = (positions: Positions, count: number) => {
      const layer = layerRef.current;
      if (!layer) return;
      const placed = propsAt(useEditor.getState().show, count);
      for (const pr of props) {
        const node = propNodes.current.get(pr.id);
        if (!node) continue;
        const at = placed[pr.id];
        if (!at) {
          node.visible(false);
          continue;
        }
        node.visible(true);
        node.position(yardToPx(at, fieldType));
        node.rotation(-at.rotation);
      }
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
  }, [active, performers, props, fieldType]);

  return (
    <Layer ref={layerRef} listening={false} visible={active}>
      {props.map((pr) => (
        <Group
          key={pr.id}
          visible={false}
          ref={(n) => {
            if (n) propNodes.current.set(pr.id, n);
            else propNodes.current.delete(pr.id);
          }}
        >
          <PropShapeNode prop={pr} />
        </Group>
      ))}
      {performers.map((p) => (
        <Group
          key={p.id}
          visible={false}
          ref={(n) => {
            if (n) nodes.current.set(p.id, n);
            else nodes.current.delete(p.id);
          }}
        >
          <ShapeMark shape={shapeOfPerformer(p, groups)} radius={PERFORMER_RADIUS} fill={p.color} stroke="#111827" strokeWidth={1} />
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
