import { useEffect, useState } from "react";
import { cleanCheckpoints, transitionOf, windowOf, type Checkpoint } from "../../core";
import { useEditor } from "../../store/editor";
import { useToolStore } from "../editor-tools/toolStore";

const btn = "rounded bg-gray-700 px-2 py-1 text-xs hover:bg-gray-600 disabled:opacity-40";

/** Slider count: geser bebas, baru disimpan saat dilepas (satu geser = satu undo). */
function CountSlider({ value, min, max, onCommit }: { value: number; min: number; max: number; onCommit: (v: number) => void }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const commit = () => {
    if (draft !== value) onCommit(draft);
  };
  return (
    <input
      type="range"
      className="w-full accent-blue-500"
      min={min}
      max={max}
      step={1}
      value={Math.min(max, Math.max(min, draft))}
      aria-label="Count"
      onChange={(e) => setDraft(Number(e.target.value))}
      onPointerUp={commit}
      onKeyUp={commit}
      onBlur={commit}
    />
  );
}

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
      className="w-12 rounded bg-gray-800 px-1 py-0.5 text-right text-gray-100"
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

function windowText(from: { startCount: number; durationCounts: number; checkpoints?: Record<string, Checkpoint[]> }, pid: string, mids: number): string {
  const w = windowOf(from.checkpoints?.[pid], from.durationCounts);
  const parts = [w.start > 0 || w.end < from.durationCounts ? `gerak ${from.startCount + w.start + 1}→${from.startCount + w.end + 1}` : "lurus"];
  if (mids > 0) parts.push(`${mids} checkpoint`);
  return parts.join(", ");
}

/** Waktu gerak performer terpilih: kapan mulai berjalan dan kapan tiba (sisanya diam), atau berangkat berurutan. */
function MoveTiming() {
  const show = useEditor((s) => s.show);
  const setId = useEditor((s) => s.currentSetId);
  const selection = useEditor((s) => s.selection);
  const [gap, setGap] = useState("2");
  const t = transitionOf(show, setId);
  const lead = selection.find((id) => t?.from.positions[id] && t?.to.positions[id]);
  if (!t || !lead) return null;
  const w = windowOf(t.from.checkpoints?.[lead], t.from.durationCounts);
  const base = t.from.startCount + 1;
  const apply = (start: number, end: number) => useEditor.getState().setMoveWindow(start - base, end - base);
  return (
    <div className="space-y-1 rounded bg-gray-900 p-2 text-xs text-gray-400">
      <div className="font-medium text-gray-300">Waktu gerak{selection.length > 1 ? ` · ${selection.length} performer` : ""}</div>
      <div className="grid grid-cols-[2.2rem_1fr_3rem] items-center gap-x-2" title="Sebelum count ini performer diam di posisi awal">
        Jalan
        <CountSlider value={base + w.start} min={base} max={base + w.end - 1} onCommit={(v) => apply(v, base + w.end)} />
        <CountInput value={base + w.start} onCommit={(v) => apply(v, base + w.end)} />
      </div>
      <div className="grid grid-cols-[2.2rem_1fr_3rem] items-center gap-x-2" title="Setelah count ini performer diam di tujuan">
        Tiba
        <CountSlider value={base + w.end} min={base + w.start + 1} max={base + t.from.durationCounts} onCommit={(v) => apply(base + w.start, v)} />
        <CountInput value={base + w.end} onCommit={(v) => apply(base + w.start, v)} />
      </div>
      <div className="flex items-center gap-1.5 border-t border-gray-800 pt-1.5" title="Urutan mengikuti roster; semua bergerak selama waktu yang sama">
        Berurutan tiap
        <input className="w-9 rounded bg-gray-800 px-1 py-0.5 text-right text-gray-100" value={gap} inputMode="numeric" onChange={(e) => setGap(e.target.value)} aria-label="Selang count" />
        ct
        <button className={btn + " ml-auto"} disabled={selection.length < 2} onClick={() => useEditor.getState().staggerMoves(Number(gap))}>
          Terapkan
        </button>
      </div>
    </div>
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
    <section className="space-y-2">
      {!t ? (
        <p className="text-xs text-gray-400">Set terakhir tidak punya transisi. Pilih set yang diikuti set lain.</p>
      ) : (
        <>
          <p className="text-xs text-gray-300">
            {t.from.name} → {t.to.name} · count {t.from.startCount + 1}–{t.from.startCount + t.from.durationCounts}
          </p>
          <div className="flex gap-1">
            <button
              className={`${btn} flex-1 ${active === "checkpoint" ? "ring-1 ring-blue-500 text-blue-300" : ""}`}
              aria-pressed={active === "checkpoint"}
              disabled={selection.length === 0}
              onClick={() => useToolStore.getState().setActive(active === "checkpoint" ? null : "checkpoint")}
            >
              ✎ Gambar jalur
            </button>
            <button className={btn} disabled={selection.length === 0} title="Hapus semua checkpoint dan waktu gerak: jalur kembali lurus" onClick={() => ed().clearCheckpoints()}>
              Lurus
            </button>
          </div>
          <p className="text-[11px] leading-snug text-gray-500">
            {selection.length === 0 ? "Pilih performer di kanvas dulu. " : ""}Tarik di kanvas = gambar jalur · klik = satu titik · tarik ◯ di garis = belokkan.
          </p>
          <MoveTiming />
          {selection.length <= 3 && (
            <ul className="space-y-1">
              {selection.map((pid) => {
                const perf = show.performers.find((p) => p.id === pid);
                const list = cleanCheckpoints(t.from.checkpoints?.[pid], t.from.durationCounts).filter((c) => !c.hold);
                if (!perf || !t.from.positions[pid] || !t.to.positions[pid]) return null;
                return (
                  <li key={pid} className="rounded bg-gray-900 p-1.5 text-xs">
                    <div className="flex items-center gap-1.5">
                      <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: perf.color }} />
                      <span className="font-medium">{perf.label}</span>
                      <span className="text-gray-500">{windowText(t.from, pid, list.length)}</span>
                    </div>
                    {list.map((c, i) => (
                      <div key={c.id} className="flex items-center gap-1.5 py-0.5">
                        <span className="w-4 text-gray-500">{i + 1}</span>
                        <CountInput value={t.from.startCount + c.count + 1} onCommit={(v) => ed().updateCheckpoint(pid, c.id, { count: v - 1 - t.from.startCount })} />
                        <span className="flex-1 text-gray-500">ct</span>
                        <button className="text-gray-400 hover:text-red-300" title="Hapus titik" onClick={() => ed().removeCheckpoint(pid, c.id)}>
                          ✕
                        </button>
                      </div>
                    ))}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
