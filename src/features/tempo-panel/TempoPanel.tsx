import type { TimeSignature } from "../../core/model";
import { addTempoChange, firstFreeCount, MAX_BPM, MIN_BPM, removeTempoChange, updateTempoChange } from "../../core/tempo";
import { NumberField } from "../../components/ui";
import { selectCurrentSet, useEditor } from "../../store/editor";

const SIGNATURES = ["2/4", "3/4", "4/4", "5/4", "6/8", "7/8"];
const field = "w-full select-text rounded-md border border-gray-600 bg-gray-900 px-2 py-1 text-sm text-gray-100";

const sigKey = (t: TimeSignature) => `${t.beats}/${t.unit}`;
const parseSig = (v: string): TimeSignature => {
  const [beats, unit] = v.split("/").map(Number);
  return { beats, unit };
};

/**
 * Perubahan tempo di tengah lagu (Show.tempoMap). Count ditampilkan 1-based (D15);
 * count 1 = Show.tempo (diatur di panel Show), jadi perubahan mulai dari count 2.
 */
export function TempoPanel() {
  const tempoMap = useEditor((s) => s.show.tempoMap);
  const baseSig = useEditor((s) => s.show.timeSignature);
  const currentStart = useEditor((s) => selectCurrentSet(s).startCount);
  const tempo = useEditor((s) => s.show.tempo);

  const commit = (next: typeof tempoMap | null) => {
    if (next) useEditor.getState().patchShow({ tempoMap: next });
  };

  const add = () => {
    const count = firstFreeCount(tempoMap, currentStart > 0 ? currentStart : 1);
    const prev = [...tempoMap].reverse().find((c) => c.count < count);
    commit(addTempoChange(tempoMap, { count, bpm: prev?.bpm ?? tempo }));
  };

  return (
    <section className="space-y-2 border-t border-gray-700 p-3">
      <div className="flex items-center justify-between">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">Perubahan tempo</h3>
        <button type="button" className="rounded bg-gray-700 px-2 py-1 text-xs hover:bg-gray-600" onClick={add} title="Tambah perubahan di awal set aktif">
          + Tambah
        </button>
      </div>
      <p className="text-xs text-gray-500">Mulai count 1: {tempo} BPM, {sigKey(baseSig)} (atur di panel Show).</p>
      {tempoMap.length === 0 && <p className="text-xs text-gray-500">Belum ada perubahan. Tempo tetap sepanjang show.</p>}
      {tempoMap.map((c, i) => (
        <div key={c.count} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2 rounded-md bg-gray-900 p-2">
          <label className="text-xs text-gray-400">
            Count
            <NumberField className={field} min={2} value={c.count + 1} onCommit={(v) => commit(updateTempoChange(tempoMap, i, { count: v - 1 }))} />
          </label>
          <label className="text-xs text-gray-400">
            BPM
            <NumberField className={field} min={MIN_BPM} max={MAX_BPM} value={c.bpm} onCommit={(v) => commit(updateTempoChange(tempoMap, i, { bpm: v }))} />
          </label>
          <button
            type="button"
            aria-label={`Hapus perubahan tempo di count ${c.count + 1}`}
            title="Hapus"
            className="h-8 rounded px-2 text-gray-400 hover:bg-gray-700 hover:text-white"
            onClick={() => commit(removeTempoChange(tempoMap, i))}
          >
            ✕
          </button>
          <label className="col-span-3 text-xs text-gray-400">
            Birama
            <select
              className={field}
              value={c.timeSignature ? sigKey(c.timeSignature) : ""}
              onChange={(e) => commit(updateTempoChange(tempoMap, i, { timeSignature: e.target.value ? parseSig(e.target.value) : null }))}
            >
              <option value="">Tetap (ikut sebelumnya)</option>
              {SIGNATURES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
        </div>
      ))}
    </section>
  );
}
