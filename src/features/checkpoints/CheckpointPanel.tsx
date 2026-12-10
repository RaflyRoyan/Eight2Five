import { useEffect, useState } from "react";
import { cleanCheckpoints, transitionOf } from "../../core";
import { useEditor } from "../../store/editor";
import { useToolStore } from "../editor-tools/toolStore";

const btn = "rounded bg-gray-700 px-2 py-1 text-xs hover:bg-gray-600 disabled:opacity-40";

/** Angka count (di lagu, 1-based) yang baru di-commit saat blur/Enter. */
function CountInput({ value, onCommit }: { value: number; onCommit: (v: number) => void }) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);
  const commit = () => {
    const v = Number(draft);
    if (Number.isInteger(v) && v !== value) onCommit(v);
    else setDraft(String(value));
  };
  return (
    <input
      className="w-14 rounded bg-gray-800 px-1 py-0.5 text-right text-gray-100"
      inputMode="numeric"
      value={draft}
      aria-label="Count checkpoint"
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        if (e.key === "Escape") setDraft(String(value));
      }}
    />
  );
}

export function CheckpointPanel() {
  const show = useEditor((s) => s.show);
  const setId = useEditor((s) => s.currentSetId);
  const selection = useEditor((s) => s.selection);
  const active = useToolStore((s) => s.active);
  const t = transitionOf(show, setId);
  const ed = useEditor.getState;

  return (
    <section className="space-y-2 border-t border-gray-700 p-3">
      <h3 className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">Checkpoint</h3>
      {!t ? (
        <p className="text-xs text-gray-400">Set terakhir tidak punya transisi. Pilih set yang diikuti set lain.</p>
      ) : (
        <>
          <p className="text-xs text-gray-400">
            {t.from.name} → {t.to.name}, {t.from.durationCounts} count (count {t.from.startCount + 1}–{t.from.startCount + t.from.durationCounts}). Tanpa checkpoint performer berjalan lurus.
          </p>
          <div className="flex flex-wrap gap-1">
            <button
              className={`${btn} ${active === "checkpoint" ? "ring-1 ring-blue-500 text-blue-300" : ""}`}
              aria-pressed={active === "checkpoint"}
              disabled={selection.length === 0}
              title="Pilih performer, lalu klik titik di kanvas. Banyak performer berbelok bersama (selisih posisi tujuan dipertahankan)."
              onClick={() => useToolStore.getState().setActive(active === "checkpoint" ? null : "checkpoint")}
            >
              + Checkpoint
            </button>
            <button className={btn} disabled={selection.length === 0} onClick={() => ed().clearCheckpoints()}>
              Hapus checkpoint terpilih
            </button>
          </div>
          {selection.length === 0 && <p className="text-xs text-gray-500">Pilih performer di kanvas dulu.</p>}
          <ul className="space-y-1">
            {selection.slice(0, 12).map((pid) => {
              const perf = show.performers.find((p) => p.id === pid);
              const list = cleanCheckpoints(t.from.checkpoints?.[pid], t.from.durationCounts);
              if (!perf || !t.from.positions[pid] || !t.to.positions[pid]) return null;
              return (
                <li key={pid} className="rounded bg-gray-900 p-1.5 text-xs">
                  <div className="mb-1 flex items-center gap-1.5">
                    <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: perf.color }} />
                    <span className="font-medium">{perf.label}</span>
                    <span className="text-gray-500">{list.length === 0 ? "lurus" : `${list.length} checkpoint`}</span>
                  </div>
                  {list.map((c, i) => (
                    <div key={c.id} className="flex items-center gap-1.5 py-0.5">
                      <span className="w-4 text-gray-500">{i + 1}</span>
                      <CountInput
                        value={t.from.startCount + c.count + 1}
                        onCommit={(v) => ed().updateCheckpoint(pid, c.id, { count: v - 1 - t.from.startCount })}
                      />
                      <span className="flex-1 text-gray-400">
                        ({c.x.toFixed(2)}, {c.y.toFixed(2)}) yd
                      </span>
                      <button className="text-gray-400 hover:text-red-300" title="Hapus checkpoint" onClick={() => ed().removeCheckpoint(pid, c.id)}>
                        ✕
                      </button>
                    </div>
                  ))}
                </li>
              );
            })}
          </ul>
          {selection.length > 12 && <p className="text-xs text-gray-500">+{selection.length - 12} performer lain (pakai tombol di atas untuk semuanya).</p>}
          <p className="text-xs text-gray-500">Geser penanda di kanvas untuk memindah; klik dua kali untuk menghapus. Angka count = hitungan di lagu.</p>
        </>
      )}
    </section>
  );
}
