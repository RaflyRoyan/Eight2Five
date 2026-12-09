import type { TimeSignature } from "../model";
import { child, childText, childrenOf, deepText, parseXml, type XmlNode } from "./xml";
import type { ParsedScore, ScoreMeasure } from "./types";

const TYPE_Q: Record<string, number> = {
  long: 16, breve: 8, whole: 4, half: 2, quarter: 1, eighth: 0.5, "16th": 0.25, "32nd": 0.125, "64th": 0.0625, "128th": 0.03125, "256th": 0.015625,
};

function fractionQuarters(s: string | undefined): number | null {
  const m = /^\s*(\d+)\s*\/\s*(\d+)\s*$/.exec(s ?? "");
  return m && Number(m[2]) > 0 ? (Number(m[1]) * 4) / Number(m[2]) : null;
}

/** Durasi Chord/Rest dalam quarter (tanpa faktor tuplet). */
function noteQuarters(el: XmlNode): number {
  const type = childText(el, "durationType");
  if (type === "measure") return fractionQuarters(childText(el, "duration")) ?? 0;
  const base = type ? TYPE_Q[type] : undefined;
  if (base === undefined) return 0;
  const dots = Number(childText(el, "dots")) || 0;
  return base * (2 - Math.pow(0.5, dots));
}

/** Format asli MuseScore (.mscx). Tempo di MuseScore tersimpan sebagai quarter per detik. */
export function parseMuseScore(xml: string): ParsedScore {
  const root = parseXml(xml);
  if (root.name !== "museScore") throw new Error("Bukan berkas MuseScore (elemen akar tidak dikenal).");
  const score = child(root, "Score");
  if (!score) throw new Error("Berkas MuseScore tidak memuat Score.");
  const staff = childrenOf(score, "Staff").find((s) => child(s, "Measure"));
  if (!staff) throw new Error("Berkas MuseScore tidak memuat birama.");
  const title = score.children.find((c) => c.name === "metaTag" && c.attrs.name === "workTitle")?.text.trim() || undefined;

  const warnings: string[] = [];
  const measures: ScoreMeasure[] = [];
  let ts: TimeSignature = { beats: 4, unit: 4 };
  let sawTs = false;
  let endings: number[] | undefined;
  let jumps = false;

  childrenOf(staff, "Measure").forEach((mn, idx) => {
    const tempos: ScoreMeasure["tempos"] = [];
    const marks: ScoreMeasure["marks"] = [];
    let repeatStart = false;
    let repeatEnd: number | undefined;
    let clearEndingsAfter = false;

    const visit = (el: XmlNode, state: { cursor: number; tuplets: number[] }) => {
      switch (el.name) {
        case "TimeSig": {
          const n = Number(childText(el, "sigN"));
          const d = Number(childText(el, "sigD"));
          if (Number.isInteger(n) && n > 0 && Number.isInteger(d) && d > 0) {
            ts = { beats: n, unit: d };
            sawTs = true;
          }
          break;
        }
        case "Tempo": {
          const qps = Number(childText(el, "tempo"));
          if (Number.isFinite(qps) && qps > 0) tempos.push({ offsetQ: state.cursor, quarterBpm: qps * 60 });
          break;
        }
        case "RehearsalMark": {
          const t = child(el, "text");
          const name = t ? deepText(t) : "";
          if (name) marks.push({ offsetQ: state.cursor, name });
          break;
        }
        case "Tuplet": {
          const a = Number(childText(el, "actualNotes"));
          const n = Number(childText(el, "normalNotes"));
          state.tuplets.push(a > 0 && n > 0 ? n / a : 1);
          break;
        }
        case "endTuplet":
          state.tuplets.pop();
          break;
        case "Chord":
        case "Rest": {
          const factor = state.tuplets.reduce((p, x) => p * x, 1);
          state.cursor += noteQuarters(el) * factor;
          break;
        }
        case "Jump":
        case "Marker":
          jumps = true;
          break;
        case "Spanner": {
          const volta = child(el, "Volta");
          if (el.attrs.type === "Volta") {
            if (volta) {
              const nums = (childText(volta, "endings") ?? "").split(/[\s,]+/).map(Number).filter((x) => Number.isInteger(x) && x > 0);
              endings = nums.length ? nums : undefined;
            } else if (child(el, "prev")) clearEndingsAfter = true;
          }
          break;
        }
      }
    };

    const state = { cursor: 0, tuplets: [] as number[] };
    for (const el of mn.children) {
      if (el.name === "voice") {
        const vs = { cursor: 0, tuplets: [] as number[] };
        for (const c of el.children) visit(c, vs);
      } else if (el.name === "startRepeat") repeatStart = true;
      else if (el.name === "endRepeat") {
        const t = Number(el.text.trim());
        repeatEnd = Number.isFinite(t) && t >= 2 ? Math.floor(t) : 2;
      } else visit(el, state);
    }

    const nominalQ = (ts.beats * 4) / ts.unit;
    const declared = fractionQuarters(mn.attrs.len);
    const isPickup = idx === 0 && declared !== null && declared < nominalQ - 1e-6;
    const quarters = declared ?? nominalQ;
    const m: ScoreMeasure = { label: String(idx + 1), quarters, ts: { ...ts }, tempos, marks };
    if (isPickup) m.pickup = true;
    if (repeatStart) m.repeatStart = true;
    if (repeatEnd) m.repeatEnd = repeatEnd;
    if (endings) m.endings = [...endings];
    measures.push(m);
    if (clearEndingsAfter) endings = undefined;
  });

  if (!sawTs) warnings.push("Time signature tidak tertulis; dipakai 4/4.");
  if (jumps) warnings.push("Partitur memuat jump/marker (D.C./D.S./coda); lompatan itu tidak diikuti, birama dihitung berurutan.");
  return { format: "musescore", title, measures, warnings };
}
