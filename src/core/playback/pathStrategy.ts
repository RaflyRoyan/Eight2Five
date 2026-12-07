import type { DrillSet, Point, Show } from "../model";

/** Konteks yang diberikan ke strategi jalur untuk satu performer pada satu transisi. */
export interface PathContext {
  show: Show;
  performerId: string;
  from: DrillSet;
  to: DrillSet;
  /** Indeks `from` pada set yang sudah diurut menurut startCount. */
  fromIndex: number;
  /** Count absolut saat ini (bisa pecahan). */
  count: number;
}

/**
 * Titik perluasan jalur per performer. `t` = progres transisi 0..1 (linear terhadap count).
 * Implementasi mendatang (jalur melengkung, follow-the-leader, ...) mengembalikan titik pada t;
 * follow-the-leader boleh membaca `ctx.show`/`ctx.count`. TIDAK ada implementasi selain linear di paket ini.
 */
export interface PathStrategy {
  pointAt(a: Point, b: Point, t: number, ctx: PathContext): Point;
}

/** Memilih strategi untuk performer/transisi; kembalikan undefined untuk memakai `linearPath`. */
export type PathResolver = (ctx: Omit<PathContext, "count">) => PathStrategy | undefined;

/** Default: lurus dari a ke b. Di t<=0 dan t>=1 mengembalikan titik ujung persis (tanpa galat pembulatan). */
export const linearPath: PathStrategy = {
  pointAt(a, b, t) {
    if (t <= 0) return { x: a.x, y: a.y };
    if (t >= 1) return { x: b.x, y: b.y };
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  },
};
