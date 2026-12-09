import type { TimeSignature } from "../model";
import { child, childText, childrenOf, deepText, parseXml, type XmlNode } from "./xml";
import type { ParsedScore, ScoreMeasure } from "./types";

const UNIT_Q: Record<string, number> = { whole: 4, half: 2, quarter: 1, eighth: 0.5, "16th": 0.25, "32nd": 0.125, "64th": 0.0625, breve: 8 };

function parseTime(t: XmlNode): TimeSignature | null {
  const b = childText(t, "beats");
  const u = Number(childText(t, "beat-type"));
  if (!b || !Number.isFinite(u) || u <= 0) return null; // senza-misura dll.
  const beats = b.split("+").reduce((s, x) => s + (Number(x) || 0), 0);
  return beats > 0 && Number.isInteger(beats) ? { beats, unit: u } : null;
}

/** Tempo (quarter/menit) dari elemen <metronome>; null bila bukan bentuk "unit = angka". */
function metronomeQuarterBpm(met: XmlNode): number | null {
  const unit = childText(met, "beat-unit");
  const perMinute = Number(/\d+(\.\d+)?/.exec(childText(met, "per-minute") ?? "")?.[0]);
  if (!unit || !(unit in UNIT_Q) || !Number.isFinite(perMinute) || perMinute <= 0) return null;
  const dots = childrenOf(met, "beat-unit-dot").length;
  const len = UNIT_Q[unit] * (2 - Math.pow(0.5, dots));
  return perMinute * len;
}

export function parseMusicXml(xml: string): ParsedScore {
  const root = parseXml(xml);
  if (root.name !== "score-partwise") {
    throw new Error(root.name === "score-timewise" ? "MusicXML 'timewise' tidak didukung; ekspor ulang sebagai partwise." : "Bukan berkas MusicXML (elemen akar tidak dikenal).");
  }
  const part = child(root, "part");
  if (!part) throw new Error("MusicXML tidak memuat part.");
  const title = childText(child(root, "work"), "work-title") ?? childText(root, "movement-title");
  const warnings: string[] = [];
  const measures: ScoreMeasure[] = [];

  let divisions = 1;
  let ts: TimeSignature = { beats: 4, unit: 4 };
  let sawTs = false;
  let endings: number[] | undefined;
  let jumps = false;

  childrenOf(part, "measure").forEach((mn, idx) => {
    let cursor = 0; // quarter
    let maxCursor = 0;
    const tempos: ScoreMeasure["tempos"] = [];
    const marks: ScoreMeasure["marks"] = [];
    let repeatStart = false;
    let repeatEnd: number | undefined;
    let clearEndingsAfter = false;

    for (const el of mn.children) {
      switch (el.name) {
        case "attributes": {
          const d = Number(childText(el, "divisions"));
          if (Number.isFinite(d) && d > 0) divisions = d;
          const t = child(el, "time");
          const parsed = t ? parseTime(t) : null;
          if (parsed) {
            ts = parsed;
            sawTs = true;
          }
          break;
        }
        case "direction": {
          const offset = Number(childText(el, "offset"));
          const at = Math.max(0, cursor + (Number.isFinite(offset) ? offset / divisions : 0));
          let got = false;
          const snd = child(el, "sound");
          const bpmAttr = Number(snd?.attrs.tempo);
          if (Number.isFinite(bpmAttr) && bpmAttr > 0) {
            tempos.push({ offsetQ: at, quarterBpm: bpmAttr });
            got = true;
          }
          for (const dt of childrenOf(el, "direction-type")) {
            const reh = child(dt, "rehearsal");
            if (reh) {
              const name = deepText(reh);
              if (name) marks.push({ offsetQ: at, name });
            }
            const met = child(dt, "metronome");
            if (met && !got) {
              const q = metronomeQuarterBpm(met);
              if (q) tempos.push({ offsetQ: at, quarterBpm: q });
            }
            if (child(dt, "segno") || child(dt, "coda")) jumps = true;
            const words = childText(dt, "words")?.toLowerCase() ?? "";
            if (/\bd\.?\s?[cs]\.?\b|\bdal segno\b|\bda capo\b|\bto coda\b|\bfine\b/.test(words)) jumps = true;
          }
          if (snd && (snd.attrs.dacapo || snd.attrs.dalsegno || snd.attrs.tocoda || snd.attrs.fine)) jumps = true;
          break;
        }
        case "sound": {
          const bpmAttr = Number(el.attrs.tempo);
          if (Number.isFinite(bpmAttr) && bpmAttr > 0) tempos.push({ offsetQ: cursor, quarterBpm: bpmAttr });
          break;
        }
        case "note": {
          if (child(el, "grace") || child(el, "chord")) break;
          const dur = Number(childText(el, "duration"));
          if (Number.isFinite(dur)) cursor += dur / divisions;
          maxCursor = Math.max(maxCursor, cursor);
          break;
        }
        case "backup": {
          const dur = Number(childText(el, "duration"));
          if (Number.isFinite(dur)) cursor = Math.max(0, cursor - dur / divisions);
          break;
        }
        case "forward": {
          const dur = Number(childText(el, "duration"));
          if (Number.isFinite(dur)) cursor += dur / divisions;
          maxCursor = Math.max(maxCursor, cursor);
          break;
        }
        case "barline": {
          const rep = child(el, "repeat");
          if (rep?.attrs.direction === "forward") repeatStart = true;
          if (rep?.attrs.direction === "backward") {
            const times = Number(rep.attrs.times);
            repeatEnd = Number.isFinite(times) && times >= 2 ? Math.floor(times) : 2;
          }
          const end = child(el, "ending");
          if (end) {
            if (end.attrs.type === "start") {
              const nums = (end.attrs.number ?? "").split(/[\s,]+/).map(Number).filter((n) => Number.isInteger(n) && n > 0);
              endings = nums.length ? nums : undefined;
            } else clearEndingsAfter = true; // stop / discontinue
          }
          break;
        }
      }
    }

    const nominalQ = (ts.beats * 4) / ts.unit;
    const implicit = mn.attrs.implicit === "yes";
    const isPickup = idx === 0 && maxCursor > 0 && (implicit || maxCursor < nominalQ - 1e-6);
    let quarters = nominalQ;
    if (isPickup) quarters = maxCursor;
    else if (implicit && maxCursor > 0) quarters = maxCursor;

    const m: ScoreMeasure = {
      label: mn.attrs.number ?? String(idx + 1),
      quarters,
      ts: { ...ts },
      tempos,
      marks,
    };
    if (isPickup) m.pickup = true;
    if (repeatStart) m.repeatStart = true;
    if (repeatEnd) m.repeatEnd = repeatEnd;
    if (endings) m.endings = [...endings];
    measures.push(m);
    if (clearEndingsAfter) endings = undefined;
  });

  if (measures.length === 0) throw new Error("MusicXML tidak memuat birama.");
  if (!sawTs) warnings.push("Time signature tidak tertulis; dipakai 4/4.");
  if (jumps) warnings.push("Partitur memuat D.C./D.S./coda/fine; lompatan itu tidak diikuti, birama dihitung berurutan.");
  return { format: "musicxml", title, measures, warnings };
}
