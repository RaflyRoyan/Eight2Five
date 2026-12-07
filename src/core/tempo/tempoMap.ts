import type { TempoMap } from "../contracts";
import type { Show, TimeSignature } from "../model";

/** Posisi musikal 1-based. `beat` bulat (ketukan ke-N dalam birama); `fraction` 0..1 di dalam ketukan. */
export interface BarBeat {
  bar: number;
  beat: number;
  fraction: number;
  beatsInBar: number;
}

/** TempoMap + posisi birama. Superset kontrak `TempoMap`, jadi bisa dipakai di mana pun TempoMap diminta. */
export interface TempoGrid extends TempoMap {
  /** Birama/ketukan (1-based) pada count (0-based internal, D15). Count negatif memperluas segmen awal ke belakang. */
  barBeatAt(count: number): BarBeat;
}

interface Segment {
  startCount: number;
  startSeconds: number;
  bpm: number;
  timeSignature: TimeSignature;
  /** Nomor birama (1-based) di awal segmen. */
  startBar: number;
}

const EPS = 1e-9;
const DEFAULT_BPM = 120;
const DEFAULT_TS: TimeSignature = { beats: 4, unit: 4 };

const validBpm = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v > 0;
const validTs = (t: TimeSignature | undefined): t is TimeSignature =>
  !!t && Number.isInteger(t.beats) && t.beats > 0 && Number.isFinite(t.unit) && t.unit > 0;

/** Bulatkan nilai yang sangat dekat bilangan bulat (hindari 2.9999999999 dibaca ketukan 2). */
const snap = (x: number) => (Math.abs(x - Math.round(x)) < EPS ? Math.round(x) : x);

/**
 * Bangun TempoMap dari Show (D9): Show.tempo/timeSignature = nilai di count 0, Show.tempoMap = perubahan setelah count 0.
 * Satu count = satu ketukan (D15); bpm = count per menit (unit time signature tidak mengubah kecepatan).
 * Perubahan tempo bersifat seketika (tanpa ramp). Entri tempoMap dengan count <= 0 atau bukan angka diabaikan;
 * bpm/time signature tidak valid mewarisi nilai sebelumnya; dua entri di count sama: yang belakangan menang.
 * Jika perubahan time signature jatuh di tengah birama, birama baru dimulai di titik perubahan.
 */
export function createTempoMap(show: Pick<Show, "tempo" | "timeSignature" | "tempoMap">): TempoGrid {
  const first: Segment = {
    startCount: 0,
    startSeconds: 0,
    bpm: validBpm(show.tempo) ? show.tempo : DEFAULT_BPM,
    timeSignature: validTs(show.timeSignature) ? { ...show.timeSignature } : { ...DEFAULT_TS },
    startBar: 1,
  };
  const segs: Segment[] = [first];
  const changes = (show.tempoMap ?? [])
    .filter((c) => Number.isFinite(c.count) && c.count > 0)
    .map((c, i) => ({ c, i }))
    .sort((a, b) => a.c.count - b.c.count || a.i - b.i)
    .map((x) => x.c);
  for (const ch of changes) {
    const prev = segs[segs.length - 1];
    const seg: Segment = {
      startCount: ch.count,
      startSeconds: prev.startSeconds + ((ch.count - prev.startCount) * 60) / prev.bpm,
      bpm: validBpm(ch.bpm) ? ch.bpm : prev.bpm,
      timeSignature: validTs(ch.timeSignature) ? { ...ch.timeSignature } : prev.timeSignature,
      startBar: prev.startBar + Math.ceil((ch.count - prev.startCount) / prev.timeSignature.beats - EPS),
    };
    if (prev.startCount === ch.count) segs[segs.length - 1] = seg;
    else segs.push(seg);
  }

  const segAtCount = (count: number): Segment => {
    let lo = 0;
    let hi = segs.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (segs[mid].startCount <= count) lo = mid;
      else hi = mid - 1;
    }
    return segs[lo];
  };
  const segAtSeconds = (s: number): Segment => {
    let lo = 0;
    let hi = segs.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (segs[mid].startSeconds <= s) lo = mid;
      else hi = mid - 1;
    }
    return segs[lo];
  };

  return {
    bpmAt: (count) => segAtCount(count).bpm,
    timeSignatureAt: (count) => ({ ...segAtCount(count).timeSignature }),
    countToSeconds(count) {
      const s = segAtCount(count);
      return s.startSeconds + ((count - s.startCount) * 60) / s.bpm;
    },
    secondsToCount(seconds) {
      const s = segAtSeconds(seconds);
      return s.startCount + ((seconds - s.startSeconds) * s.bpm) / 60;
    },
    barBeatAt(count) {
      const s = segAtCount(count);
      const beats = s.timeSignature.beats;
      const rel = snap(count - s.startCount);
      const barsIn = Math.floor(snap(rel / beats));
      const inBar = snap(rel - barsIn * beats);
      const whole = Math.floor(inBar);
      return { bar: s.startBar + barsIn, beat: whole + 1, fraction: snap(inBar - whole), beatsInBar: beats };
    },
  };
}

/** "Birama 3, ketukan 2" (+ ".5" untuk pecahan, mis. "ketukan 2.5"). */
export function formatBarBeat(bb: BarBeat): string {
  const frac = bb.fraction > 0 ? `.${Math.round(bb.fraction * 10)}` : "";
  return `Birama ${bb.bar}, ketukan ${bb.beat}${frac}`;
}

/** Nomor count untuk tampilan/export: 1-based (D15). Sumbu internal 0-based. Pecahan dipotong ke bawah. */
export const displayCount = (count: number): number => Math.floor(snap(count)) + 1;

/** Kebalikannya: nomor tampilan 1-based ke count internal 0-based. */
export const countFromDisplay = (display: number): number => display - 1;
