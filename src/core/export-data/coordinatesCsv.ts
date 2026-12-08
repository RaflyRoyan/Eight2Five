import type { ExportOptions } from "../contracts";
import type { Show } from "../model";
import { formatNotation } from "../notation";
import { buildDotBook, formatStepsToFive } from "./dotbook";

const HEADER = ["kode", "nama", "instrumen", "grup", "set", "count_awal", "durasi_count", "x_yard", "y_yard", "notasi", "n_to_5", "arah"];

function cell(v: string | number): string {
  const s = String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/**
 * Koordinat semua performer per set sebagai CSV (UTF-8, koma, CRLF), satu baris per performer per set.
 * Memakai baris dot book (D29): count_awal 1-based, n_to_5 dan arah terhadap set sebelumnya.
 * x/y selalu dalam yard (D33).
 */
export function coordinatesToCsv(show: Show, options: Pick<ExportOptions, "setRange" | "performerIds" | "stepPrecision">): string {
  const rows = buildDotBook(show, { kind: "dot-book", paper: "A4", showGhost: false, ...options });
  const byId = new Map(show.performers.map((p) => [p.id, p]));
  const groupName = new Map(show.groups.map((g) => [g.id, g.name]));
  const lines = [HEADER.join(",")];
  for (const r of rows) {
    const p = byId.get(r.performerId)!;
    lines.push(
      [
        r.performerLabel,
        p.name ?? "",
        p.instrument ?? "",
        p.groupId ? (groupName.get(p.groupId) ?? "") : "",
        r.setName,
        r.startCount,
        r.durationCounts,
        r.coordinates.x.toFixed(3),
        r.coordinates.y.toFixed(3),
        formatNotation(r.notation),
        formatStepsToFive(r.stepsToFive),
        r.direction ?? "",
      ]
        .map(cell)
        .join(","),
    );
  }
  return lines.join("\r\n") + "\r\n";
}
