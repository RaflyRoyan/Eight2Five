import { memo } from "react";
import { Layer, Line, Rect, Text } from "react-konva";
import {
  BACK_HASH_Y,
  FOOTBALL,
  FRONT_HASH_Y,
  GOAL_LINE_LEFT,
  GOAL_LINE_RIGHT,
  fieldBounds,
  getFieldSpec,
  guideLines,
  type FieldConfig,
} from "../core";
import { PX_PER_YARD as P, fieldPixelSize, yardToPx } from "../render/coords";

const LINE = "#e5e7eb";
const FAINT = "rgba(229,231,235,0.45)";

function FootballField() {
  const H = FOOTBALL.height;
  const items: React.ReactNode[] = [];
  const px = (x: number, y: number) => yardToPx({ x, y }, "football");

  // Garis tiap 5 yard (goal line s/d goal line)
  for (let x = GOAL_LINE_LEFT; x <= GOAL_LINE_RIGHT; x += 5) {
    const a = px(x, 0);
    const b = px(x, H);
    items.push(<Line key={`l${x}`} points={[a.x, a.y, b.x, b.y]} stroke={LINE} strokeWidth={x % 10 === 0 ? 1.5 : 1} />);
  }
  // Tick 1 yard di hash & sideline
  for (let x = GOAL_LINE_LEFT; x <= GOAL_LINE_RIGHT; x++) {
    for (const [y, len, dir] of [
      [FRONT_HASH_Y, 0.8, 1],
      [BACK_HASH_Y, 0.8, -1],
      [0, 1, 1],
      [H, 1, -1],
    ] as const) {
      const a = px(x, y - (y === FRONT_HASH_Y || y === BACK_HASH_Y ? len / 2 : 0));
      const b = px(x, y + (y === FRONT_HASH_Y || y === BACK_HASH_Y ? len / 2 : len * dir));
      items.push(<Line key={`t${x}-${y}`} points={[a.x, a.y, b.x, b.y]} stroke={FAINT} strokeWidth={1} />);
    }
  }
  // Angka yard (10..50..10): bawah normal, atas terbalik
  for (let x = 20; x <= 100; x += 10) {
    const label = String(Math.min(x - 10, 110 - x));
    const bottom = px(x, 7);
    const top = px(x, H - 7);
    items.push(
      <Text key={`nb${x}`} text={label} x={bottom.x - 25} y={bottom.y - 10} width={50} align="center" fontSize={20} fontStyle="bold" fill={FAINT} />,
      <Text key={`nt${x}`} text={label} x={top.x + 25} y={top.y + 10} width={50} align="center" rotation={180} fontSize={20} fontStyle="bold" fill={FAINT} />,
    );
  }

  const { w, h } = fieldPixelSize("football");
  return (
    <>
      <Rect width={w} height={h} fill="#14532d" listening={false} />
      <Rect x={0} y={0} width={GOAL_LINE_LEFT * P} height={h} fill="#166534" listening={false} />
      <Rect x={GOAL_LINE_RIGHT * P} y={0} width={10 * P} height={h} fill="#166534" listening={false} />
      {items}
      <Rect width={w} height={h} stroke={LINE} strokeWidth={3} listening={false} />
    </>
  );
}

/** Lantai indoor (garis 5 yd) atau lapangan kustom (polos). */
function PlainFloor({ field }: { field: FieldConfig }) {
  const spec = getFieldSpec(field);
  const { w, h } = fieldPixelSize(field);
  const lines: React.ReactNode[] = [];
  if (field.kind === "indoor") {
    for (let x = 5; x < spec.width; x += 5) lines.push(<Line key={`x${x}`} points={[x * P, 0, x * P, h]} stroke={FAINT} />);
    for (let y = 5; y < spec.height; y += 5) lines.push(<Line key={`y${y}`} points={[0, y * P, w, y * P]} stroke={FAINT} />);
  }
  return (
    <>
      <Rect width={w} height={h} fill={field.kind === "custom" ? "#1f4a3a" : "#1e3a5f"} listening={false} />
      {lines}
      <Rect width={w} height={h} stroke={LINE} strokeWidth={3} listening={false} />
    </>
  );
}

const AREA = "#fbbf24";

/** Area tim (disorot) dan garis panduan A/B/C (label di atas dan bawah). Digambar di atas lapangan dasar. */
function TeamOverlay({ field }: { field: FieldConfig }) {
  const items: React.ReactNode[] = [];
  const b = fieldBounds(field);
  const tl = yardToPx({ x: b.x, y: b.y + b.height }, field);
  const wpx = b.width * P;
  const hpx = b.height * P;
  if (field.teamArea) {
    items.push(<Rect key="area" x={tl.x} y={tl.y} width={wpx} height={hpx} fill="rgba(255,255,255,0.07)" stroke={AREA} strokeWidth={2} dash={[10, 6]} listening={false} />);
  }
  for (const g of guideLines(field)) {
    const a = yardToPx({ x: g.x, y: b.y }, field);
    const z = yardToPx({ x: g.x, y: b.y + b.height }, field);
    const strong = g.side === "center";
    items.push(
      <Line key={`g${g.side}${g.label}`} points={[a.x, a.y, z.x, z.y]} stroke={AREA} opacity={strong ? 0.8 : 0.5} strokeWidth={strong ? 2 : 1.25} dash={strong ? undefined : [8, 6]} listening={false} />,
      <Text key={`gt${g.side}${g.label}`} text={g.label} x={z.x - 15} y={z.y + 3} width={30} align="center" fontSize={16} fontStyle="bold" fill={AREA} listening={false} />,
      <Text key={`gb${g.side}${g.label}`} text={g.label} x={a.x - 15} y={a.y - 19} width={30} align="center" fontSize={16} fontStyle="bold" fill={AREA} listening={false} />,
    );
  }
  return <>{items}</>;
}

export const FieldLayer = memo(function FieldLayer({ field }: { field: FieldConfig }) {
  return (
    <Layer listening={false}>
      {field.kind === "football" ? <FootballField /> : <PlainFloor field={field} />}
      <TeamOverlay field={field} />
    </Layer>
  );
});
