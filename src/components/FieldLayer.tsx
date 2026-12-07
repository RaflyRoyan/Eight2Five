import { memo } from "react";
import { Layer, Line, Rect, Text } from "react-konva";
import {
  BACK_HASH_Y,
  FOOTBALL,
  FRONT_HASH_Y,
  GOAL_LINE_LEFT,
  GOAL_LINE_RIGHT,
  INDOOR,
  type FieldType,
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

function IndoorFloor() {
  const { w, h } = fieldPixelSize("indoor");
  const lines: React.ReactNode[] = [];
  for (let x = 5; x < INDOOR.width; x += 5) lines.push(<Line key={`x${x}`} points={[x * P, 0, x * P, h]} stroke={FAINT} />);
  for (let y = 5; y < INDOOR.height; y += 5) lines.push(<Line key={`y${y}`} points={[0, y * P, w, y * P]} stroke={FAINT} />);
  return (
    <>
      <Rect width={w} height={h} fill="#1e3a5f" listening={false} />
      {lines}
      <Rect width={w} height={h} stroke={LINE} strokeWidth={3} listening={false} />
    </>
  );
}

export const FieldLayer = memo(function FieldLayer({ fieldType }: { fieldType: FieldType }) {
  return <Layer listening={false}>{fieldType === "football" ? <FootballField /> : <IndoorFloor />}</Layer>;
});
