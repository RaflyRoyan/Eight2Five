import type { DotBookRow, ExportOptions } from "../contracts";
import type { Point, Show } from "../model";
import { legsOf, waypointsOf } from "../checkpoints";
import { toNotation } from "../notation";
import { assertValidExportOptions, selectedSetIndices } from "./options";

const SAME_EPS = 1e-6;
/** Sumbu minor dianggap bagian dari arah bila >= 25% sumbu dominan. */
const MINOR_AXIS_RATIO = 0.25;

/** Langkah per 5 yard (D16): durationCounts set asal * 5 / jarak (yard), satu langkah per count. Null jika tidak bergerak / durasi tidak valid. Dibulatkan 1 desimal. */
export function computeStepsToFive(from: Point, to: Point, durationCounts: number): number | null {
  const dist = Math.hypot(to.x - from.x, to.y - from.y);
  if (dist < SAME_EPS || !(durationCounts > 0)) return null;
  return Math.round(((durationCounts * 5) / dist) * 10) / 10;
}

/** "8 to 5", "7.5 to 5"; "" untuk null. */
export function formatStepsToFive(n: number | null): string {
  return n === null ? "" : `${n} to 5`;
}

/** Arah gerak (D18): dx>0 "toward Side 2", dx<0 "toward Side 1", dy>0 "back", dy<0 "front". Null jika diam. */
export function computeDirection(from: Point, to: Point): string | null {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  const dom = Math.max(ax, ay);
  if (Math.hypot(dx, dy) < SAME_EPS) return null;
  const parts: string[] = [];
  if (ax >= MINOR_AXIS_RATIO * dom) parts.push(dx > 0 ? "toward Side 2" : "toward Side 1");
  if (ay >= MINOR_AXIS_RATIO * dom) parts.push(dy > 0 ? "back" : "front");
  return parts.join(", ");
}

/**
 * Baris dot book, urut: performer (urutan show.performers) lalu set (urutan array).
 * `startCount` pada baris = count pertama set versi TAMPILAN 1-based (set.startCount + 1, D15); count terakhir tampilan = startCount + durationCounts - 1.
 * N-to-5/arah dihitung terhadap set SEBELUMNYA di show penuh (meski di luar rentang). Performer yang tak punya posisi di sebuah set dilewati.
 */
export function buildDotBook(show: Show, options: ExportOptions): DotBookRow[] {
  assertValidExportOptions(show, options);
  const setIdx = selectedSetIndices(show, options);
  const wanted = options.performerIds ? new Set(options.performerIds) : null;
  const rows: DotBookRow[] = [];
  for (const perf of show.performers) {
    if (wanted && !wanted.has(perf.id)) continue;
    for (const i of setIdx) {
      const set = show.sets[i];
      const pos = set.positions[perf.id];
      if (!pos) continue;
      const prevSet = i > 0 ? show.sets[i - 1] : null;
      const prev = prevSet?.positions[perf.id] ?? null;
      let legFrom = prev;
      let legCounts = prevSet?.durationCounts ?? 0;
      if (prev && prevSet) {
        // Checkpoint: satu baris per titik singgah, lalu baris set memakai segmen terakhir.
        const wps = waypointsOf(prev, pos, prevSet.durationCounts, prevSet.checkpoints?.[perf.id]);
        const legs = legsOf(wps);
        if (legs.length > 1) {
          legs.slice(0, -1).forEach((leg, n) => {
            rows.push({
              performerId: perf.id,
              performerLabel: perf.label,
              setId: set.id,
              setName: `${set.name} (checkpoint ${n + 1})`,
              setIndex: i,
              startCount: prevSet.startCount + leg.startOffset + leg.counts + 1,
              durationCounts: leg.counts,
              coordinates: { x: leg.to.x, y: leg.to.y },
              notation: toNotation(leg.to, show.field, { hash: show.hashStandard, stepPrecision: options.stepPrecision }),
              stepsToFive: computeStepsToFive(leg.from, leg.to, leg.counts),
              direction: computeDirection(leg.from, leg.to),
              checkpoint: n + 1,
            });
          });
          const lastLeg = legs[legs.length - 1];
          legFrom = lastLeg.from;
          legCounts = lastLeg.counts;
        }
      }
      rows.push({
        performerId: perf.id,
        performerLabel: perf.label,
        setId: set.id,
        setName: set.name,
        setIndex: i,
        startCount: set.startCount + 1,
        durationCounts: set.durationCounts,
        coordinates: { x: pos.x, y: pos.y },
        notation: toNotation(pos, show.field, { hash: show.hashStandard, stepPrecision: options.stepPrecision }),
        stepsToFive: legFrom && prevSet ? computeStepsToFive(legFrom, pos, legCounts) : null,
        direction: legFrom ? computeDirection(legFrom, pos) : null,
      });
    }
  }
  return rows;
}
