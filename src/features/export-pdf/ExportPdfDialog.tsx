import { useMemo, useState } from "react";
import type { ExportKind, ExportOptions, PaperSize } from "../../core/contracts";
import { createExportPlan, validateExportOptions } from "../../core/export-data";
import { useEditor } from "../../store/editor";
import { useUi } from "../../store/ui";
import { useExport } from "../../store/slots/export";
import { requestCancelPdfExport, runPdfExport } from "./runExport";

const KINDS: Array<[ExportKind, string]> = [
  ["drill-chart", "Drill chart (1 halaman per set)"],
  ["dot-book", "Dot book (tabel per performer)"],
  ["binder", "Binder (drill chart lalu dot book)"],
  ["production-sheet", "Lembar produksi (tabel set, count, tempo, catatan)"],
];

export function ExportPdfDialog({ onClose }: { onClose(): void }) {
  const show = useEditor((s) => s.show);
  const { running, progress, etaSeconds, error } = useExport();
  const [kind, setKind] = useState<ExportKind>("binder");
  const [paper, setPaper] = useState<PaperSize>("A4");
  const [from, setFrom] = useState(0);
  const [to, setTo] = useState(Math.max(0, show.sets.length - 1));
  const [allPerf, setAllPerf] = useState(true);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [showGhost, setShowGhost] = useState(true);
  const [showGrid, setShowGrid] = useState(() => useUi.getState().grid);
  const [stepPrecision, setStepPrecision] = useState<0.5 | 1>(0.5);
  const [result, setResult] = useState<string | null>(null);

  const options: ExportOptions = useMemo(
    () => ({
      kind,
      paper,
      showGhost,
      showGrid,
      stepPrecision,
      setRange: show.sets.length ? [from, to] : undefined,
      performerIds: allPerf ? undefined : [...chosen],
    }),
    [kind, paper, showGhost, showGrid, stepPrecision, from, to, allPerf, chosen, show.sets.length],
  );
  const errors = useMemo(() => validateExportOptions(show, options), [show, options]);
  const pageCount = useMemo(() => {
    if (errors.length) return null;
    try {
      return createExportPlan(show, options).pageCount;
    } catch {
      return null;
    }
  }, [show, options, errors]);

  const busy = running !== null;
  const start = async () => {
    setResult(null);
    const r = await runPdfExport(show, options);
    if (r.status === "saved") setResult(`Tersimpan: ${r.path} (${r.pages} halaman)`);
    else if (r.status === "cancelled") setResult("Dibatalkan.");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" role="dialog" aria-modal="true">
      <div className="max-h-[90vh] w-[460px] overflow-y-auto rounded-lg border border-gray-600 bg-gray-800 p-4 text-sm text-gray-100">
        <h2 className="mb-3 text-base font-semibold">Export PDF</h2>
        <fieldset disabled={busy} className="flex flex-col gap-3">
          <label className="flex flex-col gap-1">
            Jenis
            <select className="rounded bg-gray-700 px-2 py-1" value={kind} onChange={(e) => setKind(e.target.value as ExportKind)}>
              {KINDS.map(([k, l]) => (
                <option key={k} value={k}>{l}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            Kertas (landscape)
            <select className="rounded bg-gray-700 px-2 py-1" value={paper} onChange={(e) => setPaper(e.target.value as PaperSize)}>
              <option value="A4">A4</option>
              <option value="Letter">Letter</option>
            </select>
          </label>
          {show.sets.length > 0 && (
            <div className="flex items-center gap-2">
              Set dari
              <select className="rounded bg-gray-700 px-2 py-1" value={from} onChange={(e) => setFrom(Number(e.target.value))}>
                {show.sets.map((s, i) => (
                  <option key={s.id} value={i}>{i + 1}. {s.name}</option>
                ))}
              </select>
              sampai
              <select className="rounded bg-gray-700 px-2 py-1" value={to} onChange={(e) => setTo(Number(e.target.value))}>
                {show.sets.map((s, i) => (
                  <option key={s.id} value={i}>{i + 1}. {s.name}</option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={allPerf} onChange={(e) => setAllPerf(e.target.checked)} />
              Semua performer ({show.performers.length})
            </label>
            {!allPerf && (
              <div className="mt-1 max-h-32 overflow-y-auto rounded border border-gray-600 p-2">
                {show.performers.map((p) => (
                  <label key={p.id} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={chosen.has(p.id)}
                      onChange={(e) => {
                        const n = new Set(chosen);
                        if (e.target.checked) n.add(p.id);
                        else n.delete(p.id);
                        setChosen(n);
                      }}
                    />
                    {p.label}
                  </label>
                ))}
              </div>
            )}
          </div>
          {(kind === "drill-chart" || kind === "binder") && (
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={showGrid} onChange={(e) => setShowGrid(e.target.checked)} />
              Tampilkan grid (1 step / 4 step / 5 yard)
            </label>
          )}
          {(kind === "drill-chart" || kind === "binder") && (
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={showGhost} onChange={(e) => setShowGhost(e.target.checked)} />
              Tampilkan ghost (posisi set sebelumnya)
            </label>
          )}
          {(kind === "dot-book" || kind === "binder") && (
            <label className="flex flex-col gap-1">
              Presisi step notasi
              <select className="rounded bg-gray-700 px-2 py-1" value={stepPrecision} onChange={(e) => setStepPrecision(Number(e.target.value) as 0.5 | 1)}>
                <option value={0.5}>0.5 step</option>
                <option value={1}>1 step</option>
              </select>
            </label>
          )}
        </fieldset>

        {errors.length > 0 && <ul className="mt-3 list-disc pl-5 text-amber-400">{errors.map((e) => <li key={e}>{e}</li>)}</ul>}
        {pageCount !== null && !busy && <p className="mt-3 text-gray-400">Perkiraan {pageCount} halaman.</p>}
        {busy && (
          <div className="mt-3">
            <div className="h-2 w-full overflow-hidden rounded bg-gray-700">
              <div className="h-full bg-blue-500" style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
            <p className="mt-1 text-gray-400">
              {Math.round(progress * 100)}%{etaSeconds !== null ? ` - sisa sekitar ${Math.ceil(etaSeconds)} dtk` : ""}
            </p>
          </div>
        )}
        {error && !busy && <p className="mt-3 text-red-400">{error}</p>}
        {result && !busy && !error && <p className="mt-3 text-green-400">{result}</p>}

        <div className="mt-4 flex justify-end gap-2">
          {busy ? (
            <button className="rounded bg-red-700 px-3 py-1 hover:bg-red-600" onClick={requestCancelPdfExport}>Batalkan export</button>
          ) : (
            <>
              <button className="rounded bg-gray-700 px-3 py-1 hover:bg-gray-600" onClick={onClose}>Tutup</button>
              <button
                className="rounded bg-blue-600 px-3 py-1 hover:bg-blue-500 disabled:opacity-40"
                disabled={errors.length > 0}
                onClick={() => {
                  useExport.getState().set({ error: null });
                  void start();
                }}
              >
                Export...
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
