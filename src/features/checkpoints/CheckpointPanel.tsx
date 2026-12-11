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
    <div className="space-y-1.5 rounded bg-gray-900 p-2 text-xs">
      <div className="font-medium text-gray-300">Waktu gerak{selection.length > 1 ? ` (${selection.length} performer)` : ""}</div>
      <div className="text-gray-400">
        <div className="flex items-center justify-between gap-2">
          Diam dulu, mulai jalan di count
          <CountInput value={base + w.start} onCommit={(v) => apply(v, base + w.end)} />
        </div>
        <CountSlider value={base + w.start} min={base} max={base + w.end - 1} onCommit={(v) => apply(v, base + w.end)} />
      </div>
      <div className="text-gray-400">
        <div className="flex items-center justify-between gap-2">
          Tiba di tujuan di count
          <CountInput value={base + w.end} onCommit={(v) => apply(base + w.start, v)} />
        </div>
        <CountSlider value={base + w.end} min={base + w.start + 1} max={base + t.from.durationCounts} onCommit={(v) => apply(base + w.start, v)} />
      </div>
      <p className="text-gray-500">Count {base} sampai {base + t.from.durationCounts}. Sebelum jalan performer diam di posisi awal, setelah tiba diam di tujuan. Angka mengikuti performer terpilih pertama.</p>
      <div className="flex items-center gap-1.5 border-t border-gray-800 pt-1.5 text-gray-400">
        Berangkat berurutan, selang
        <input className="w-10 rounded bg-gray-800 px-1 py-0.5 text-right text-gray-100" value={gap} inputMode="numeric" onChange={(e) => setGap(e.target.value)} aria-label="Selang count" />
        count
        <button className={btn} disabled={selection.length < 2} title="Urutan mengikuti roster; semua bergerak selama waktu yang sama" onClick={() => useEditor.getState().staggerMoves(Number(gap))}>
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
    <section className="space-y-2 border-t border-gray-700 p-3">
      <h3 className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">Checkpoint</h3>
      {!t ? (
        <p className="text-xs text-gray-400">Set terakhir tidak punya transisi. Pilih set yang diikuti set lain.</p>
      ) : (
        <>
          <p className="text-xs text-gray-400">
            {t.from.name} → {t.to.name}, {t.from.durationCounts} count (count {t.from.startCount + 1}–{t.from.startCount + t.from.durationCounts}). Tanpa checkpoint performer berjalan lurus.
          </p>
          <ol className="list-inside list-decimal space-y-0.5 text-xs text-gray-400">
            <li>Pilih performer di kanvas.</li>
            <li>Tekan Gambar jalur, lalu tarik di kanvas dari mana saja; jalur otomatis dibagi per count.</li>
            <li>Atur kapan diam dan kapan jalan dengan slider.</li>
          </ol>
          <div className="flex flex-wrap gap-1">
            <button
              className={`${btn} ${active === "checkpoint" ? "ring-1 ring-blue-500 text-blue-300" : ""}`}
              aria-pressed={active === "checkpoint"}
              disabled={selection.length === 0}
              title="Pilih performer, lalu tarik di kanvas untuk menggambar jalur (count otomatis). Klik = satu titik singgah. Banyak performer: semua mengikuti bentuk jalur yang sama."
              onClick={() => useToolStore.getState().setActive(active === "checkpoint" ? null : "checkpoint")}
            >
              ✎ Gambar jalur
            </button>
            <button className={btn} disabled={selection.length === 0} onClick={() => ed().clearCheckpoints()}>
              Hapus checkpoint terpilih
            </button>
          </div>
          {selection.length === 0 && <p className="text-xs text-gray-500">Pilih performer di kanvas dulu.</p>}
          <MoveTiming />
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
                    <span className="text-gray-500">{windowText(t.from, pid, list.filter((c) => !c.hold).length)}</span>
                  </div>
                  {list.filter((c) => !c.hold).map((c, i) => (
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
