import { useEffect, useMemo, useState } from "react";
import { createFramePlan, defaultVideoOptions, estimateOutputBytes, type Resolution, type VideoJobOptions } from "../../core/video";
import { useEditor } from "../../store/editor";
import { useUi } from "../../store/ui";
import { useExport } from "../../store/slots/export";
import { probeVideoSupport, type VideoSupportReport } from "./probe";
import { requestCancelVideoExport, runVideoExport, type VideoOutcome } from "./runExport";

const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export function ExportVideoDialog({ onClose }: { onClose(): void }) {
  const show = useEditor((s) => s.show);
  const { running, progress, etaSeconds, error } = useExport();
  const [resolution, setResolution] = useState<Resolution>("720p");
  const [showLabels, setShowLabels] = useState(true);
  const [showCounts, setShowCounts] = useState(true);
  const [showSetName, setShowSetName] = useState(true);
  const [showGrid, setShowGrid] = useState(() => useUi.getState().grid);
  const [includeAudio, setIncludeAudio] = useState(show.audio !== null);
  const [support, setSupport] = useState<VideoSupportReport | null>(null);
  const [outcome, setOutcome] = useState<VideoOutcome | null>(null);

  useEffect(() => {
    let alive = true;
    void probeVideoSupport().then((r) => alive && setSupport(r));
    return () => {
      alive = false;
    };
  }, []);

  const options: VideoJobOptions = useMemo(
    () => ({ ...defaultVideoOptions(show), resolution, showLabels, showCounts, showSetName, showGrid, includeAudio: includeAudio && show.audio !== null }),
    [show, resolution, showLabels, showCounts, showSetName, showGrid, includeAudio],
  );
  const plan = useMemo(() => createFramePlan(show, options.fps), [show, options.fps]);
  const sizeMb = plan.frameCount > 0 ? estimateOutputBytes(plan.durationSeconds, resolution, options.includeAudio) / 1048576 : 0;

  const busy = running !== null;
  const unsupported =
    support !== null && (!support.webCodecs ? "WebCodecs tidak tersedia di WebView2 ini." : !support.video[resolution].supported ? `H.264 ${resolution} tidak didukung di komputer ini.` : null);

  const start = async (opts: VideoJobOptions) => {
    setOutcome(null);
    useExport.getState().set({ error: null });
    setOutcome(await runVideoExport(show, opts));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" role="dialog" aria-modal="true">
      <div className="max-h-[90vh] w-[460px] overflow-y-auto rounded-lg border border-gray-600 bg-gray-800 p-4 text-sm text-gray-100">
        <h2 className="mb-3 text-base font-semibold">Export video (MP4)</h2>
        <fieldset disabled={busy} className="flex flex-col gap-3">
          <label className="flex flex-col gap-1">
            Resolusi (30 fps)
            <select className="rounded bg-gray-700 px-2 py-1" value={resolution} onChange={(e) => setResolution(e.target.value as Resolution)}>
              <option value="720p">720p (1280x720)</option>
              <option value="1080p">1080p (1920x1080)</option>
            </select>
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={showGrid} onChange={(e) => setShowGrid(e.target.checked)} />
            Tampilkan grid (1 step / 4 step / 5 yard)
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={showLabels} onChange={(e) => setShowLabels(e.target.checked)} />
            Label performer
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={showCounts} onChange={(e) => setShowCounts(e.target.checked)} />
            Nomor count dan birama/ketukan
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={showSetName} onChange={(e) => setShowSetName(e.target.checked)} />
            Nama set
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={includeAudio && show.audio !== null} disabled={show.audio === null} onChange={(e) => setIncludeAudio(e.target.checked)} />
            Sertakan audio {show.audio ? `(${show.audio.fileName}, offset ${show.audio.offsetSeconds} dtk)` : "(Show belum punya audio)"}
          </label>
        </fieldset>

        {plan.frameCount > 0 && !busy && (
          <p className="mt-3 text-gray-400">
            {plan.frameCount} frame, durasi {fmtTime(plan.durationSeconds)}; perkiraan ukuran ~{sizeMb.toFixed(1)} MB (ditahan di memori sampai selesai).
          </p>
        )}
        {plan.frameCount === 0 && <p className="mt-3 text-amber-400">Show kosong: tambahkan set dulu.</p>}
        {unsupported && <p className="mt-3 text-amber-400">{unsupported}</p>}

        {busy && (
          <div className="mt-3">
            <div className="h-2 w-full overflow-hidden rounded bg-gray-700">
              <div className="h-full bg-blue-500" style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
            <p className="mt-1 text-gray-400">
              {progress >= 0.97 ? "Menyelesaikan berkas..." : `${Math.round(progress * 100)}%`}
              {etaSeconds !== null && progress < 0.97 ? ` - sisa sekitar ${Math.ceil(etaSeconds)} dtk` : ""}
            </p>
          </div>
        )}
        {error && !busy && <p className="mt-3 text-red-400">{error}</p>}
        {outcome?.status === "saved" && !busy && (
          <p className="mt-3 text-green-400">
            Tersimpan: {outcome.path} ({outcome.frames} frame, {(outcome.bytes / 1048576).toFixed(1)} MB{outcome.withAudio ? ", dengan audio" : ", tanpa audio"})
          </p>
        )}
        {outcome?.status === "cancelled" && !busy && <p className="mt-3 text-gray-300">Dibatalkan. Tidak ada berkas ditulis.</p>}

        <div className="mt-4 flex justify-end gap-2">
          {busy ? (
            <button className="rounded bg-red-700 px-3 py-1 hover:bg-red-600" onClick={requestCancelVideoExport}>Batalkan export</button>
          ) : (
            <>
              <button className="rounded bg-gray-700 px-3 py-1 hover:bg-gray-600" onClick={onClose}>Tutup</button>
              {outcome?.status === "error" && outcome.canRetryWithoutAudio && (
                <button className="rounded bg-amber-600 px-3 py-1 hover:bg-amber-500" onClick={() => void start({ ...options, includeAudio: false })}>
                  Export tanpa audio
                </button>
              )}
              <button
                className="rounded bg-blue-600 px-3 py-1 hover:bg-blue-500 disabled:opacity-40"
                disabled={plan.frameCount === 0 || !!unsupported}
                onClick={() => void start(options)}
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
