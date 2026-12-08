import type { DrillSet, Show } from "../../model";
import { presetField } from "../../field";

export const mkSet = (id: string, startCount: number, durationCounts: number, positions: DrillSet["positions"] = {}): DrillSet => ({
  id,
  name: `Set ${id}`,
  startCount,
  durationCounts,
  positions,
});

export const mkShow = (sets: DrillSet[], patch: Partial<Show> = {}): Show => ({
  name: "Show Uji",
  tempo: 120,
  timeSignature: { beats: 4, unit: 4 },
  tempoMap: [],
  rehearsalMarks: [],
  field: presetField("football"), props: [], groups: [],
  hashStandard: "college",
  performers: [
    { id: "p", label: "A1", color: "#ff0000" },
    { id: "q", label: "A2", color: "#0000ff" },
  ],
  sets,
  audio: null,
  validation: { minDistanceYards: 1, minStepsToFive: 6, checkBounds: true },
  ...patch,
});
