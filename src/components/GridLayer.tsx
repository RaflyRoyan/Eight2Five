import { Layer, Shape } from "react-konva";
import { YARDS_PER_STEP, getFieldSpec, type FieldRef } from "../core";
import { gridLines, visibleGridLevels, type GridLevel } from "../core/grid";
import { PX_PER_YARD as P, fieldPixelSize } from "../render/coords";
import { useUi } from "../store/ui";

const BASE_ALPHA: Record<GridLevel, number> = { minor: 0.1, medium: 0.2, major: 0.32 };
const LEVELS: GridLevel[] = ["minor", "medium", "major"];

/**
 * Grid 8-to-5 (alat bantu): garis tiap 1 / 4 / 8 step (atau kelipatan gridStep dari pengaturan). Lebar garis tetap px layar (strokeScaleEnabled=false);
 * tingkat yang terlalu rapat untuk zoom saat ini disembunyikan. Tidak menangkap event.
 */
export function GridLayer({ fieldType, scale }: { fieldType: FieldRef; scale: number }) {
  const { gridStep, gridStrength, gridWidth } = useUi((s) => s.prefs);
  const { w, h } = fieldPixelSize(fieldType);
  const lines = gridLines(fieldType, gridStep);
  const fieldH = getFieldSpec(fieldType).height;
  const visible = visibleGridLevels(scale * P * YARDS_PER_STEP * gridStep);
  return (
    <Layer listening={false}>
      {LEVELS.filter((l) => visible[l]).map((level) => {
        const set = lines.filter((g) => g.level === level);
        return (
          <Shape
            key={level}
            stroke={`rgba(255,255,255,${Math.min(1, BASE_ALPHA[level] * gridStrength).toFixed(3)})`}
            strokeWidth={gridWidth}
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
