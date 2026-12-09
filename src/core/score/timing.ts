import type { TempoChange, TimeSignature } from "../model";
import { MAX_BPM, MIN_BPM } from "../tempo/tempoEdit";
import type { ParsedScore, ScoreMeasure, ScoreTiming } from "./types";

const DEFAULT_QUARTER_BPM = 120;
const round2 = (x: number) => Math.round(x * 100) / 100;
const sameTs = (a: TimeSignature, b: TimeSignature) => a.beats === b.beats && a.unit === b.unit;

/** Urutan main dengan repeat dan volta diurai. D.C./D.S./coda tidak didukung (diabaikan). */
export function expandRepeats(ms: readonly ScoreMeasure[]): { measures: ScoreMeasure[]; warnings: string[] } {
  const out: ScoreMeasure[] = [];
  const warnings: string[] = [];
  let i = 0;
  let startIdx = 0;
  let pass = 1;
  let prevHadEndings = false;
  let guard = 0;
  while (i < ms.length) {
    if (++guard > 20000) {
      warnings.push("Repeat terlalu rumit atau tak berujung; sisa partitur dilewati.");
      break;
    }
    const m = ms[i];
    if (m.repeatStart && startIdx !== i) {
      startIdx = i;
      pass = 1;
    }
    if (!m.endings && prevHadEndings) {
      startIdx = i;
      pass = 1;
    }
    prevHadEndings = !!m.endings;
    if (m.endings && !m.endings.includes(pass)) {
      i++;
      continue;
    }
    out.push(m);
    if (m.repeatEnd && pass < m.repeatEnd) {
      pass++;
      i = startIdx;
      prevHadEndings = false;
      continue;
    }
    if (m.repeatEnd) {
      startIdx = i + 1;
      pass = 1;
    }
    i++;
  }
  return { measures: out, warnings };
}

interface Ev {
  count: number;
  qBpm?: number;
  ts?: TimeSignature;
}

/**
 * Ubah birama partitur menjadi tempo, time signature, tempoMap, dan rehearsal mark.
 * Satu count = satu ketukan sesuai penyebut time signature (4/4 → seperempat, 6/8 → seperdelapan), bpm = count/menit.
 * Panjang birama mengikuti partitur sehingga nomor birama di timeline cocok dengan partitur.
 */
export function buildTiming(parsed: ParsedScore, opts: { expandRepeats: boolean }): ScoreTiming {
  const warnings = [...parsed.warnings];
  let ms = parsed.measures;
  if (ms.length === 0) throw new Error("Tidak ada birama yang terbaca dari berkas.");

  let pickupCounts = 0;
  if (ms[0].pickup && ms.length > 1) {
    const p = ms[0];
    pickupCounts = Math.round((p.quarters * p.ts.unit) / 4);
    const next = ms[1];
    // Tempo dan rehearsal mark di anakrusis berlaku mulai birama 1.
    ms = [
      { ...next, tempos: [...p.tempos.map((t) => ({ ...t, offsetQ: 0 })), ...next.tempos], marks: [...p.marks.map((k) => ({ ...k, offsetQ: 0 })), ...next.marks] },
      ...ms.slice(2),
    ];
  }
  if (opts.expandRepeats) {
    const ex = expandRepeats(ms);
    ms = ex.measures;
    warnings.push(...ex.warnings);
  }

  const evs: Ev[] = [];
  const marks: { name: string; count: number }[] = [];
  let cursor = 0;
  let effTs: TimeSignature | null = null;
  for (const m of ms) {
    const nominalQ = (m.ts.beats * 4) / m.ts.unit;
    const lenCounts = (m.quarters * m.ts.unit) / 4;
    let ts = m.ts;
    if (Math.abs(m.quarters - nominalQ) > 1e-6) {
      const whole = Math.round(lenCounts);
      if (whole >= 1 && Math.abs(lenCounts - whole) < 1e-6) ts = { beats: whole, unit: m.ts.unit };
      warnings.push(`Birama ${m.label} berukuran tidak biasa (${whole} ketukan, bukan ${m.ts.beats}); ditandai sebagai ${ts.beats}/${ts.unit}.`);
    }
    if (!effTs || !sameTs(effTs, ts)) {
      evs.push({ count: Math.round(cursor), ts });
      effTs = ts;
    }
    for (const t of m.tempos) evs.push({ count: Math.round(cursor + (t.offsetQ * m.ts.unit) / 4), qBpm: t.quarterBpm });
    for (const k of m.marks) {
      const count = Math.round(cursor + (k.offsetQ * m.ts.unit) / 4);
      if (!marks.some((x) => x.count === count && x.name === k.name)) marks.push({ name: k.name, count });
    }
    cursor += lenCounts;
  }

  const groups = new Map<number, { q?: number; ts?: TimeSignature }>();
  for (const e of evs) {
    const g = groups.get(e.count) ?? {};
    if (e.qBpm !== undefined) g.q = e.qBpm;
    if (e.ts) g.ts = e.ts;
    groups.set(e.count, g);
  }
  const first = groups.get(0);
  let curTs = first?.ts ?? ms[0].ts;
  let curQ = first?.q;
  if (curQ === undefined) {
    curQ = DEFAULT_QUARTER_BPM;
    warnings.push(
      [...groups.values()].some((g) => g.q !== undefined)
        ? "Tempo di birama 1 tidak tertulis di partitur; dipakai 120 sampai tempo berikutnya."
        : "Partitur tidak memuat tempo; dipakai 120. Atur tempo di panel Perubahan tempo.",
    );
  }
  const bpmOf = (q: number, ts: TimeSignature) => {
    const raw = round2((q * ts.unit) / 4);
    const clamped = Math.min(MAX_BPM, Math.max(MIN_BPM, raw));
    if (clamped !== raw) warnings.push(`Tempo ${raw} count/menit di luar batas ${MIN_BPM}-${MAX_BPM}; dipakai ${clamped}.`);
    return clamped;
  };
  const tempo = bpmOf(curQ, curTs);
  const timeSignature = { ...curTs };
  let lastBpm = tempo;
  let lastTs = curTs;
  const tempoMap: TempoChange[] = [];
  for (const c of [...groups.keys()].filter((k) => k > 0).sort((a, b) => a - b)) {
    const g = groups.get(c)!;
    if (g.q !== undefined) curQ = g.q;
    if (g.ts) curTs = g.ts;
    const bpm = bpmOf(curQ, curTs);
    const tsChanged = !!g.ts && !sameTs(g.ts, lastTs);
    if (bpm !== lastBpm || tsChanged) {
      const change: TempoChange = { count: c, bpm };
      if (tsChanged) change.timeSignature = { ...curTs };
      tempoMap.push(change);
      lastBpm = bpm;
      lastTs = curTs;
    }
  }

  return {
    tempo,
    timeSignature,
    tempoMap,
    rehearsalMarks: marks.sort((a, b) => a.count - b.count),
    totalCounts: Math.round(cursor),
    bars: ms.length,
    pickupCounts,
    partial: false,
    warnings,
  };
}
