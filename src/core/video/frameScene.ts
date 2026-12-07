import type { TempoMap } from "../contracts";
import type { Positions, PropPlacement, Show } from "../model";
import { propsAt } from "../props";
import { positionAt, sortedSets } from "../playback";
import { displayCount, formatBarBeat, type TempoGrid } from "../tempo";
import type { VideoFramePlan } from "./framePlan";

export interface FrameOverlay {
  /** Nama set yang sedang aktif (set terakhir dengan startCount <= count); null bila tidak ada set. */
  setName: string | null;
  setIndex: number;
  /** Nomor count 1-based (D15), dijepit ke [1, endCount]. */
  countNumber: number;
  countLabel: string;
  /** "Birama 3, ketukan 2" */
  barBeatLabel: string;
}

export interface FrameScene {
  frame: number;
  seconds: number;
  /** Count absolut 0-based (bisa pecahan), dijepit ke [0, endCount]. */
  count: number;
  positions: Positions;
  /** Penempatan properti pada frame ini (id -> posisi + rotasi). */
  props: Record<string, PropPlacement>;
  overlay: FrameOverlay;
}

/** Index set aktif pada count (set terakhir dengan startCount <= count; sebelum set pertama = 0). -1 bila tanpa set. */
export function activeSetIndex(show: Pick<Show, "sets">, count: number): number {
  const sets = sortedSets(show);
  if (sets.length === 0) return -1;
  let idx = 0;
  for (let i = 0; i < sets.length; i++) if (sets[i].startCount <= count + 1e-9) idx = i;
  return idx;
}

export function overlayAt(show: Show, tempo: TempoGrid, count: number, endCount: number): FrameOverlay {
  const sets = sortedSets(show);
  const idx = activeSetIndex(show, count);
  const raw = displayCount(count);
  const countNumber = Math.max(1, endCount > 0 ? Math.min(raw, endCount) : raw);
  return {
    setName: idx >= 0 ? sets[idx].name : null,
    setIndex: idx,
    countNumber,
    countLabel: `Count ${countNumber}`,
    barBeatLabel: formatBarBeat(tempo.barBeatAt(count)),
  };
}

/** Semua yang perlu digambar pada frame i: frame -> detik -> count (secondsToCount) -> posisi (positionAt). */
export function sceneForFrame(show: Show, tempo: TempoGrid & TempoMap, plan: VideoFramePlan, frame: number): FrameScene {
  const seconds = plan.timeOfFrame(frame);
  const count = Math.min(plan.endCount, Math.max(0, tempo.secondsToCount(seconds)));
  return { frame, seconds, count, positions: positionAt(show, count), props: propsAt(show, count), overlay: overlayAt(show, tempo, count, plan.endCount) };
}
