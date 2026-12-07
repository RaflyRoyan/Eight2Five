import { useEffect, useMemo, useState } from "react";
import type { ValidationIssue, ValidationKind } from "../../core/contracts";
import type { ValidationSettings } from "../../core/model";
import { displayCount } from "../../core/tempo";
import { useEditor } from "../../store/editor";
import { usePlayback } from "../../store/slots/playback";
import { useValidation } from "../../store/slots/validation";
import { getPlaybackController } from "../playback";
import { runValidationNow } from "./runner";

const KIND_LABEL: Record<ValidationKind, string> = {
  collision: "Tabrakan",
  "step-too-large": "Langkah besar",
  "out-of-bounds": "Keluar lapangan",
  "path-cross": "Jalur menyilang",
};
const KIND_COLOR: Record<ValidationKind, string> = {
  collision: "text-red-400",
  "step-too-large": "text-amber-400",
  "out-of-bounds": "text-fuchsia-400",
  "path-cross": "text-sky-400",
};
/** Batas baris yang dirender (daftar sangat panjang tetap ringan). */
export const MAX_ROWS = 500;

function SettingNumber(props: {
  label: string;
  value: number;
  step: number;
  min: number;
  disabled: boolean;
  onCommit(v: number): void;
}) {
  const [draft, setDraft] = useState(String(props.value));
  useEffect(() => setDraft(String(props.value)), [props.value]);
  const commit = () => {
    const v = Number(draft.replace(",", "."));
    if (draft.trim() === "" || !Number.isFinite(v) || v < props.min) setDraft(String(props.value));
    else if (v !== props.value) props.onCommit(v);
  };
  return (
    <label className="flex items-center gap-1">
      <span className="text-gray-400">{props.label}</span>
      <input
        type="number"
        className="w-16 rounded bg-gray-700 px-1 py-0.5 text-gray-100 disabled:opacity-40"
        value={draft}
        step={props.step}
        min={props.min}
        disabled={props.disabled}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
      />
    </label>
  );
}

export function ValidationPanel() {
  const issues = useValidation((s) => s.issues);
  const computing = useValidation((s) => s.computing);
  const highlighted = useValidation((s) => s.highlighted);
  const lastRun = useValidation((s) => s.lastRun);
  const settings = useEditor((s) => s.show.validation);
  const sets = useEditor((s) => s.show.sets);
  const performers = useEditor((s) => s.show.performers);
  const locked = usePlayback((s) => s.status !== "stopped");

  const labels = useMemo(() => new Map(performers.map((p) => [p.id, p.label])), [performers]);
  const setNames = useMemo(() => new Map(sets.map((s) => [s.id, s.name])), [sets]);
  const patch = (p: Partial<ValidationSettings>) => useEditor.getState().patchShow({ validation: { ...settings, ...p } });

  const go = (i: ValidationIssue) => {
    useValidation.getState().set({ highlighted: i.id });
    getPlaybackController().seek(i.count);
  };
  const shown = issues.slice(0, MAX_ROWS);

  return (
    <div className="flex max-h-56 flex-col text-xs">
      <div className="flex flex-wrap items-center gap-3 border-b border-gray-700 px-3 py-1.5">
        <SettingNumber label="Jarak min (yd)" value={settings.minDistanceYards} step={0.25} min={0} disabled={locked} onCommit={(v) => patch({ minDistanceYards: v })} />
        <SettingNumber label="Min N-to-5" value={settings.minStepsToFive} step={0.5} min={0} disabled={locked} onCommit={(v) => patch({ minStepsToFive: v })} />
        <label className="flex items-center gap-1">
          <input type="checkbox" checked={settings.checkBounds} disabled={locked} onChange={(e) => patch({ checkBounds: e.target.checked })} />
          <span className="text-gray-400">Cek batas lapangan</span>
        </label>
        <button className="rounded bg-gray-700 px-2 py-0.5 hover:bg-gray-600 disabled:opacity-40" disabled={computing} onClick={() => void runValidationNow()}>
          Hitung ulang
        </button>
        <span className="text-gray-400">
          {computing ? "Menghitung..." : `${issues.length} masalah`}
          {lastRun && !computing ? ` (${lastRun.ms.toFixed(0)} ms, ${lastRun.computed} transisi dihitung, ${lastRun.cached} dari cache)` : ""}
        </span>
        {locked && <span className="text-amber-400">Editor terkunci (playback); tekan Stop untuk mengubah batas.</span>}
      </div>
      <div className="overflow-y-auto">
        {issues.length === 0 && !computing ? (
          <p className="px-3 py-2 text-gray-400">Tidak ada masalah ditemukan.</p>
        ) : (
          <table className="w-full text-left">
            <thead className="sticky top-0 bg-gray-800 text-gray-400">
              <tr>
                <th className="px-3 py-1 font-normal">Set</th>
                <th className="px-2 py-1 font-normal">Count</th>
                <th className="px-2 py-1 font-normal">Performer</th>
                <th className="px-2 py-1 font-normal">Jenis</th>
                <th className="px-2 py-1 font-normal">Pesan</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((i) => (
                <tr
                  key={i.id}
                  onClick={() => go(i)}
                  className={`cursor-pointer hover:bg-gray-700 ${highlighted === i.id ? "bg-gray-700" : ""}`}
                >
                  <td className="px-3 py-0.5">{setNames.get(i.setId) ?? i.setId}</td>
                  <td className="px-2 py-0.5">{displayCount(i.count)}</td>
                  <td className="px-2 py-0.5">{i.performerIds.map((id) => labels.get(id) ?? id).join(", ")}</td>
                  <td className={`px-2 py-0.5 ${KIND_COLOR[i.kind]}`}>{KIND_LABEL[i.kind]}</td>
                  <td className="px-2 py-0.5 text-gray-300">{i.message}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {issues.length > MAX_ROWS && <p className="px-3 py-1 text-gray-400">Menampilkan {MAX_ROWS} dari {issues.length} masalah.</p>}
      </div>
    </div>
  );
}
