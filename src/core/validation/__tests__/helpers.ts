import type { DrillSet, Positions, Show, ValidationSettings } from "../../model";
import { DEFAULT_VALIDATION } from "../../model";

export const set = (id: string, startCount: number, durationCounts: number, positions: Positions): DrillSet => ({
  id, name: id, startCount, durationCounts, positions,
});

export function mkShow(sets: DrillSet[], ids?: string[], fieldType: Show["fieldType"] = "football"): Show {
  const all = ids ?? [...new Set(sets.flatMap((s) => Object.keys(s.positions)))];
  return {
    name: "t", tempo: 120, timeSignature: { beats: 4, unit: 4 }, tempoMap: [], rehearsalMarks: [], fieldType,
    hashStandard: "college",
    performers: all.map((id) => ({ id, label: id.toUpperCase(), color: "#fff" })),
    sets, audio: null, validation: { ...DEFAULT_VALIDATION },
  };
}

export const settings = (patch: Partial<ValidationSettings> = {}): ValidationSettings => ({ ...DEFAULT_VALIDATION, ...patch });
