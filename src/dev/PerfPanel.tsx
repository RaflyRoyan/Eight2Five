/** Alat uji performa — hanya dimuat saat DEV (lihat App.tsx). Tidak ikut build produksi. */
import Konva from "konva/lib/Core.js";
import { useState } from "react";
import { createEmptyShow, type Show } from "../core";
import { useEditor } from "../store/editor";

const PERFORMERS = 200;
const SETS = 20;
const DRAGGED = 100;
const FRAMES = 300;

export function generateStressShow(performers = PERFORMERS, sets = SETS): Show {
  const base = createEmptyShow(`Stress ${performers}x${sets}`);
  const ps = Array.from({ length: performers }, (_, i) => ({
    id: `p${i}`,
    label: String(i + 1),
    color: `hsl(${(i * 47) % 360} 70% 50%)`,
  }));
  const cols = 20;
  const mk = (s: number) =>
    Object.fromEntries(
      ps.map((p, i) => [p.id, { x: 20 + (i % cols) * 4 + (s % 3), y: 8 + Math.floor(i / cols) * 3 + (s % 5) * 0.5 }]),
    );
  return {
    ...base,
    performers: ps,
    sets: Array.from({ length: sets }, (_, s) => ({
      id: `set-${s + 1}`,
      name: `Set ${s + 1}`,
      startCount: s * 8,
      durationCounts: 8,
      positions: mk(s),
    })),
  };
}

export interface PerfResult {
  performers: number;
  sets: number;
  dragged: number;
  frames: number;
  avgFps: number;
  p95FrameMs: number;
  worstFrameMs: number;
  minFps: number;
}

/** Simulasi drag 100 performer: tiap frame jalankan jalur yang sama dengan drag asli (moveSelected → React → Konva). */
export type BenchMode = "store" | "imperative";

/**
 * mode "store": tiap frame lewat store → React → Konva (jalur lama / kandidat jalur playback).
 * mode "imperative": meniru drag sungguhan sekarang — node Konva digeser langsung, store di-commit sekali di akhir.
 */
export async function runDragBenchmark(mode: BenchMode = "imperative"): Promise<PerfResult & { mode: BenchMode }> {
  const st = useEditor.getState();
  st.loadShow(generateStressShow(), null);
  const ids = useEditor.getState().show.performers.slice(0, DRAGGED).map((p) => p.id);
  useEditor.getState().setSelection(ids);
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); // warm-up render

  const stage = Konva.stages[Konva.stages.length - 1];
  const nodes = ids.map((id) => stage.findOne(`#p-${id}`)!);
  const origin = nodes.map((n) => ({ x: n.x(), y: n.y() }));
  if (mode === "store") useEditor.getState().beginGesture();
  const times: number[] = [];
  let last = performance.now();
  for (let f = 0; f < FRAMES; f++) {
    const dx = Math.cos(f / 20) * 0.2;
    const dy = Math.sin(f / 20) * 0.2;
    if (mode === "store") {
      useEditor.getState().moveSelected(Object.fromEntries(ids.map((id) => [id, { x: dx, y: dy }])));
    } else {
      nodes.forEach((n, i) => n.position({ x: origin[i].x + dx * 100, y: origin[i].y + dy * 100 }));
    }
    const now = await new Promise<number>((r) => requestAnimationFrame(r));
    times.push(now - last);
    last = now;
  }
  if (mode === "store") useEditor.getState().endGesture();
  else useEditor.getState().moveSelected(Object.fromEntries(ids.map((id) => [id, { x: 0.5, y: 0.5 }])));

  const sorted = [...times].sort((a, b) => a - b);
  const avg = times.reduce((a, b) => a + b, 0) / times.length;
  const worst = sorted[sorted.length - 1];
  return {
    mode,
    performers: PERFORMERS,
    sets: SETS,
    dragged: DRAGGED,
    frames: FRAMES,
    avgFps: Math.round((1000 / avg) * 10) / 10,
    p95FrameMs: Math.round(sorted[Math.floor(sorted.length * 0.95)] * 10) / 10,
    worstFrameMs: Math.round(worst * 10) / 10,
    minFps: Math.round((1000 / worst) * 10) / 10,
  };
}

export default function PerfPanel() {
  const [res, setRes] = useState<(PerfResult & { mode: BenchMode }) | null>(null);
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<BenchMode>("imperative");
  Object.assign(window, { __runPerf: runDragBenchmark, __konva: Konva });
  return (
    <div className="fixed bottom-48 right-80 z-50 rounded border border-amber-500/50 bg-black/80 p-2 text-xs text-amber-200">
      <select className="mr-1 rounded bg-gray-800 px-1 py-1" value={mode} onChange={(e) => setMode(e.target.value as BenchMode)}>
        <option value="imperative">drag (imperatif)</option>
        <option value="store">via store</option>
      </select>
      <button
        disabled={busy}
        className="rounded bg-amber-600 px-2 py-1 text-white disabled:opacity-50"
        onClick={async () => {
          setBusy(true);
          setRes(await runDragBenchmark(mode));
          setBusy(false);
        }}
      >
        {busy ? "Mengukur…" : `[DEV] Perf: ${PERFORMERS} performer, ${SETS} set, drag ${DRAGGED}`}
      </button>
      {res && <pre className="mt-1">{JSON.stringify(res, null, 1)}</pre>}
    </div>
  );
}
