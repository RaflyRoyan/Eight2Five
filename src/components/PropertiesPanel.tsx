import { useEffect, useState, type ReactNode } from "react";
import { formatNotation, toNotation } from "../core";
import { isValidBpm, MAX_BPM, MIN_BPM } from "../core/tempo";
import { NumberField } from "./ui";
import { useRegistry } from "../features/registry";
import { selectCurrentSet, useEditor } from "../store/editor";
import { useToolStore } from "../features/editor-tools/toolStore";

const input = "mt-1 w-full select-text rounded-md border border-gray-600 bg-gray-900 px-2 py-1.5 text-sm text-gray-100";

const SIGNATURES = ["2/4", "3/4", "4/4", "5/4", "6/8", "7/8"];

const OPEN_KEY = "eight2five.sidebar.v1";

function loadOpen(): string {
  try {
    return localStorage.getItem(OPEN_KEY) ?? "show";
  } catch {
    return "show";
  }
}

/** Satu bagian akordeon: hanya yang terbuka menampilkan isinya, sisanya cuma kepala satu baris. */
function Section({ id, title, badge, open, onToggle, children }: { id: string; title: string; badge?: string; open: boolean; onToggle: (id: string) => void; children: ReactNode }) {
  return (
    <section className="border-b border-gray-700">
      <button
        className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-semibold uppercase tracking-wider text-gray-300 hover:bg-gray-700/60"
        aria-expanded={open}
        onClick={() => onToggle(id)}
      >
        <span className="w-3 text-gray-500">{open ? "▾" : "▸"}</span>
        <span className="flex-1">{title}</span>
        {badge && <span className="rounded bg-gray-700 px-1.5 text-[10px] font-normal normal-case text-gray-300">{badge}</span>}
      </button>
      {open && <div className="px-3 pb-3 pt-1">{children}</div>}
    </section>
  );
}

export function PropertiesPanel() {
  const show = useEditor((s) => s.show);
  const set = useEditor(selectCurrentSet);
  const selection = useEditor((s) => s.selection);
  const { renameShow, renameSet, setDuration, patchShow, setSetNotes } = useEditor.getState();
  const extra = useRegistry((s) => s.sidePanels);
  const [open, setOpen] = useState(loadOpen);
  const tool = useToolStore((s) => s.active);
  const toggle = (id: string) => setOpen((cur) => (cur === id ? "" : id));
  useEffect(() => {
    try {
      localStorage.setItem(OPEN_KEY, open);
    } catch {
      /* penyimpanan tidak tersedia */
    }
  }, [open]);
  // Memilih alat membuka panel yang relevan.
  useEffect(() => {
    if (tool === "checkpoint") setOpen("checkpoints");
    else if (tool === "freehand" || tool === "bulk" || tool === "place" || tool === "sketch" || tool === "measure") setOpen("shape-ops");
    else if (tool) setOpen("shape-ops");
  }, [tool]);

  const selected = show.performers.filter((p) => selection.includes(p.id) && set.positions[p.id]);

  return (
    <aside className="w-72 shrink-0 overflow-y-auto border-l border-gray-700 bg-gray-800 text-sm">
      <Section id="show" title="Show & set" badge={set.name} open={open === "show"} onToggle={toggle}>
      <section className="space-y-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">Show</h3>
        <label className="block text-xs text-gray-400">
          Nama
          <input className={input} value={show.name} onChange={(e) => renameShow(e.target.value)} />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="block text-xs text-gray-400">
            Tempo (BPM)
            <NumberField className={input} min={MIN_BPM} max={MAX_BPM} value={show.tempo} onCommit={(v) => isValidBpm(v) && patchShow({ tempo: v })} />
          </label>
          <label className="block text-xs text-gray-400">
            Birama
            <select
              className={input}
              value={`${show.timeSignature.beats}/${show.timeSignature.unit}`}
              onChange={(e) => {
                const [beats, unit] = e.target.value.split("/").map(Number);
                patchShow({ timeSignature: { beats, unit } });
              }}
            >
              {(SIGNATURES.includes(`${show.timeSignature.beats}/${show.timeSignature.unit}`) ? SIGNATURES : [`${show.timeSignature.beats}/${show.timeSignature.unit}`, ...SIGNATURES]).map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="text-xs text-gray-400">{show.performers.length} performer</div>
      </section>

      <section className="mt-4 space-y-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">Set</h3>
        <label className="block text-xs text-gray-400">
          Nama set
          <input className={input} value={set.name} onChange={(e) => renameSet(set.id, e.target.value)} />
        </label>
        <label className="block text-xs text-gray-400">
          Durasi (count)
          <input
            className={input}
            type="number"
            min={1}
            value={set.durationCounts}
            onChange={(e) => setDuration(set.id, Number(e.target.value))}
          />
        </label>
        <label className="block text-xs text-gray-400">
          Catatan set
          <textarea
            key={set.id + (set.notes ?? "")}
            className={input + " h-16 resize-y"}
            placeholder="Mis. mulai dari kiri, guard masuk di count 5"
            defaultValue={set.notes ?? ""}
            onBlur={(e) => e.target.value !== (set.notes ?? "") && setSetNotes(set.id, e.target.value)}
          />
        </label>
      </section>
      </Section>

      <Section id="selection" title="Seleksi" badge={String(selected.length)} open={open === "selection"} onToggle={toggle}>
      <section className="space-y-2">
        {selected.length === 0 && <p className="text-xs text-gray-500">Belum ada performer terpilih.</p>}
        {selected.slice(0, 20).map((p) => {
          const pos = set.positions[p.id];
          return (
            <div key={p.id} className="rounded bg-gray-900 p-2 text-xs">
              <div className="flex items-center gap-2 font-semibold">
                <span className="inline-block h-3 w-3 rounded-full" style={{ background: p.color }} />
                {p.label}
              </div>
              <div className="mt-1 text-gray-400">
                x {pos.x.toFixed(2)} yd, y {pos.y.toFixed(2)} yd
              </div>
              <div className="mt-1 text-gray-300">{formatNotation(toNotation(pos, show.field))}</div>
            </div>
          );
        })}
        {selected.length > 20 && <p className="text-xs text-gray-500">…dan {selected.length - 20} lainnya</p>}
      </section>
      </Section>
      {extra.map((p) => (
        <Section key={p.id} id={p.id} title={p.title} open={open === p.id} onToggle={toggle}>
          <p.component />
        </Section>
      ))}
    </aside>
  );
}
