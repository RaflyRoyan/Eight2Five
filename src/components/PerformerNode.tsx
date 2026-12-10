import type Konva from "konva";
import { memo } from "react";
import { Group, Text } from "react-konva";
import type { PerformerShape } from "../core/model";
import { ShapeMark } from "./ShapeMark";
import { useEditor } from "../store/editor";

export const PERFORMER_RADIUS = 7;
export const performerNodeId = (id: string) => `p-${id}`;

export interface PerformerNodeProps {
  id: string;
  label: string;
  color: string;
  shape: PerformerShape;
  x: number;
  y: number;
  selected: boolean;
  draggable: boolean;
  onDragStart: (id: string, node: Konva.Node) => void;
  onDragMove: (id: string, node: Konva.Node) => void;
  onDragEnd: (id: string, node: Konva.Node) => void;
}

/** Props hanya primitif + callback stabil, jadi React.memo mencegah render ulang node yang tidak berubah. */
export const PerformerNode = memo(function PerformerNode(p: PerformerNodeProps) {
  return (
    <Group
      id={performerNodeId(p.id)}
      x={p.x}
      y={p.y}
      draggable={p.draggable}
      onMouseDown={(e) => {
        if (e.evt.button !== 0) return;
        e.cancelBubble = true;
        if (!p.draggable) return; // dikunci (grup) atau playback: tidak bisa dipilih
        const st = useEditor.getState();
        if (e.evt.shiftKey) {
          st.setSelection(st.selection.includes(p.id) ? st.selection.filter((i) => i !== p.id) : [...st.selection, p.id]);
        } else if (!st.selection.includes(p.id)) {
          st.setSelection([p.id]);
        }
      }}
      onDragStart={(e) => p.onDragStart(p.id, e.target)}
      onDragMove={(e) => p.onDragMove(p.id, e.target)}
      onDragEnd={(e) => p.onDragEnd(p.id, e.target)}
    >
      <ShapeMark shape={p.shape} radius={PERFORMER_RADIUS} fill={p.color} stroke={p.selected ? "#ffffff" : "#111827"} strokeWidth={p.selected ? 2.5 : 1} />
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
  );
});
