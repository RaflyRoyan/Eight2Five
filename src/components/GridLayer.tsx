import { Layer, Shape } from "react-konva";
import { YARDS_PER_STEP, getFieldSpec, type FieldType } from "../core";
import { gridLines, visibleGridLevels, type GridLevel } from "../core/grid";
import { PX_PER_YARD as P, fieldPixelSize } from "../render/coords";

const STYLE: Record<GridLevel, { stroke: string; width: number }> = {
  minor: { stroke: "rgba(255,255,255,0.10)", width: 1 },
  medium: { stroke: "rgba(255,255,255,0.20)", width: 1 },
  major: { stroke: "rgba(255,255,255,0.32)", width: 1 },
};
const LEVELS: GridLevel[] = ["minor", "medium", "major"];

/**
 * Grid 8-to-5 (alat bantu): garis tiap 1 / 4 / 8 step. Lebar garis tetap 1 px layar (strokeScaleEnabled=false);
 * tingkat yang terlalu rapat untuk zoom saat ini disembunyikan. Tidak menangkap event.
 */
export function GridLayer({ fieldType, scale }: { fieldType: FieldType; scale: number }) {
  const { w, h } = fieldPixelSize(fieldType);
  const lines = gridLines(fieldType);
  const fieldH = getFieldSpec(fieldType).height;
  const visible = visibleGridLevels(scale * P * YARDS_PER_STEP);
  return (
    <Layer listening={false}>
      {LEVELS.filter((l) => visible[l]).map((level) => {
        const set = lines.filter((g) => g.level === level);
        return (
          <Shape
            key={level}
            stroke={STYLE[level].stroke}
            strokeWidth={STYLE[level].width}
            strokeScaleEnabled={false}
            sceneFunc={(ctx, shape) => {
              ctx.beginPath();
              for (const g of set) {
                if (g.axis === "x") {
                  ctx.moveTo(g.at * P, 0);
                  ctx.lineTo(g.at * P, h);
                } else {
                  const y = (fieldH - g.at) * P;
                  ctx.moveTo(0, y);
                  ctx.lineTo(w, y);
                }
              }
              ctx.strokeShape(shape);
            }}
          />
        );
      })}
    </Layer>
  );
}
