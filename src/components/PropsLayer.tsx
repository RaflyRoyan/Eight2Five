import { Group, Layer } from "react-konva";
import { selectCurrentSet, useEditor } from "../store/editor";
import { usePlayback } from "../store/slots/playback";
import { useUi } from "../store/ui";
import { pxToYard, yardToPx } from "../render/coords";
import { PropShapeNode } from "./PropShapeNode";

/**
 * Properti pada set aktif (di bawah performer). Bisa di-drag; posisi di-commit sekali saat drag selesai (D11).
 * Disembunyikan saat playback: layer playback menggambar versi animasinya.
 */
export function PropsLayer() {
  const props = useEditor((s) => s.show.props);
  const placements = useEditor((s) => selectCurrentSet(s).propPlacements);
  const field = useEditor((s) => s.show.field);
  const selectedId = useUi((s) => s.selectedPropId);
  const locked = usePlayback((s) => s.status !== "stopped");

  return (
    <Layer visible={!locked}>
      {props.map((p) => {
        const at = placements?.[p.id];
        if (!at) return null;
        const px = yardToPx(at, field);
        return (
          <Group
            key={p.id}
            x={px.x}
            y={px.y}
            rotation={-at.rotation}
            draggable
            onMouseDown={(e) => {
              if (e.evt.button !== 0) return;
              e.cancelBubble = true;
              useUi.getState().selectProp(p.id);
            }}
            onDragEnd={(e) => {
              const yd = pxToYard({ x: e.target.x(), y: e.target.y() }, field);
              useEditor.getState().moveProp(p.id, { x: yd.x, y: yd.y });
            }}
          >
            <PropShapeNode prop={p} selected={selectedId === p.id} />
          </Group>
        );
      })}
    </Layer>
  );
}
