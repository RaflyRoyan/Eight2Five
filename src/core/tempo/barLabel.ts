import type { TimeSignature } from "../model";
import type { TempoGrid } from "./tempoMap";

const EPS = 1e-9;
const tsText = (t: TimeSignature) => `${t.beats}/${t.unit}`;

/**
 * Pembuat label birama untuk satu set, mis. "birama 1–2 · 2 birama 4/4".
 * Set yang tidak pas birama: "birama 1–3 · 2 birama + 3 count 4/4" (mulai di tengah birama diberi "mulai ketuk N").
 * Bila time signature berubah di dalam set, ukuran birama tidak diringkas: "birama 4–6 · 4/4→3/4".
 */
export function makeBarLabeler(grid: TempoGrid): (startCount: number, durationCounts: number) => string {
  return (start, dur) => {
    if (!(dur > 0)) return "";
    const s = grid.barBeatAt(start);
    const end = start + dur;
    const e = grid.barBeatAt(end);
    const endsOnDownbeat = e.beat === 1 && e.fraction === 0;
    const lastBar = endsOnDownbeat ? e.bar - 1 : e.bar;
    const range = lastBar > s.bar ? `${s.bar}–${lastBar}` : `${s.bar}`;
    const startNote = s.beat === 1 && s.fraction === 0 ? "" : ` (mulai ketuk ${s.beat})`;

    const tsFirst = grid.timeSignatureAt(start);
    const tsLast = grid.timeSignatureAt(Math.max(start, end - 0.5));
    if (tsFirst.beats !== tsLast.beats || tsFirst.unit !== tsLast.unit) {
      return `birama ${range}${startNote} · ${tsText(tsFirst)}→${tsText(tsLast)}`;
    }
    const whole = Math.floor(dur / tsFirst.beats + EPS);
    const rem = Math.round((dur - whole * tsFirst.beats) * 1e6) / 1e6;
    const parts: string[] = [];
    if (whole > 0) parts.push(`${whole} birama`);
    if (rem > EPS) parts.push(`${rem} count`);
    return `birama ${range}${startNote} · ${parts.join(" + ")} ${tsText(tsFirst)}`;
  };
}
