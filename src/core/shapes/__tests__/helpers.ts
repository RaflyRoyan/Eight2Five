import type { Point, Positions } from "../../model";

export function makePositions(n: number): { positions: Positions; ids: string[] } {
  const positions: Positions = {};
  const ids: string[] = [];
  for (let i = 0; i < n; i++) {
    const id = `p${i}`;
    ids.push(id);
    positions[id] = { x: 20 + ((i * 7) % 13) + i * 0.3, y: 10 + ((i * 5) % 11) + i * 0.2 };
  }
  positions.other = { x: 1, y: 2 };
  return { positions, ids };
}

export const deepFreeze = <T>(o: T): T => {
  if (o && typeof o === "object") {
    Object.freeze(o);
    for (const v of Object.values(o as object)) deepFreeze(v);
  }
  return o;
};

export const pts = (pos: Positions, ids: string[]): Point[] => ids.map((i) => pos[i]);
export const gaps = (p: Point[]): number[] => p.slice(1).map((q, i) => Math.hypot(q.x - p[i].x, q.y - p[i].y));
export const near = (a: number, b: number, tol = 1e-6) => Math.abs(a - b) <= tol;
