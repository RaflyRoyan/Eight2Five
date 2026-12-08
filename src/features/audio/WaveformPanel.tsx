import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  PEAKS_PER_SECOND,
  countToX,
  fitView,
  followPlayhead,
  panBy,
  tickStep,
  waveformColumns,
  xToCount,
  zoomAt,
  type WaveView,
} from "../../core/audio";
import { detectTempo, type BeatEstimate } from "../../core/audio";
import { showEndCount } from "../../core/playback/positionAt";
import { createTempoMap, displayCount } from "../../core/tempo";
import { useEditor } from "../../store/editor";
import { useAudio } from "../../store/slots/audio";
import { usePlayback } from "../../store/slots/playback";
import { getPlaybackController } from "../playback";
import { getAudioManager } from "./instance";

const HEIGHT = 120;
const btn = "rounded bg-gray-700 px-2 py-1 text-xs hover:bg-gray-600 disabled:opacity-40";

/** Tab "Waveform": puncak audio per count (1-based di label, D15), playhead imperatif, klik/seret untuk seek, roda = zoom, Shift+roda = geser. */
export function WaveformPanel() {
  const track = useAudio((s) => s.track);
  const status = useAudio((s) => s.status);
  const error = useAudio((s) => s.error);
  const resolvedPath = useAudio((s) => s.resolvedPath);
  const show = useEditor((s) => s.show);
  const playing = usePlayback((s) => s.status === "playing");
  const [msg, setMsg] = useState<string | null>(null);
  const [est, setEst] = useState<BeatEstimate | null>(null);
  const [offsetText, setOffsetText] = useState("0");
  const [width, setWidth] = useState(600);
  const [view, setView] = useState<WaveView | null>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<WaveView | null>(null);

  const grid = useMemo(() => createTempoMap(show), [show.tempo, show.timeSignature, show.tempoMap]); // eslint-disable-line react-hooks/exhaustive-deps
  const total = useMemo(() => Math.max(1, showEndCount(show)), [show.sets]); // eslint-disable-line react-hooks/exhaustive-deps
  const offset = track?.ref.offsetSeconds ?? show.audio?.offsetSeconds ?? 0;
  const m = getAudioManager();

  useEffect(() => setOffsetText(String(offset)), [offset]);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(Math.max(50, Math.floor(el.clientWidth))));
    ro.observe(el);
    setWidth(Math.max(50, Math.floor(el.clientWidth)));
    return () => ro.disconnect();
  }, []);

  const v = view ?? fitView(total, width);
  viewRef.current = v;

  const placeHead = useCallback(
    (count: number) => {
      const cur = viewRef.current;
      const el = headRef.current;
      if (!cur || !el) return;
      el.style.transform = `translateX(${countToX(cur, count)}px)`;
      if (usePlayback.getState().status === "playing") {
        const f = followPlayhead(cur, count, total, width);
        if (f !== cur) setView(f);
      }
    },
    [total, width],
  );

  useEffect(() => getPlaybackController().subscribe((_p, count) => placeHead(count)), [placeHead]);
  useEffect(() => placeHead(usePlayback.getState().count), [placeHead, v]);

  // Gambar waveform + tick count (hanya saat view/track/tempo berubah, bukan per frame).
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const dpr = window.devicePixelRatio || 1;
    cv.width = Math.floor(width * dpr);
    cv.height = Math.floor(HEIGHT * dpr);
    const g = cv.getContext("2d");
    if (!g) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = "#111827";
    g.fillRect(0, 0, width, HEIGHT);
    const mid = (HEIGHT - 16) / 2 + 16;
    const amp = (HEIGHT - 16) / 2 - 2;
    // grid count
    const step = tickStep(v, 48);
    g.font = "10px sans-serif";
    g.textBaseline = "top";
    const first = Math.ceil(v.startCount / step) * step;
    for (let c = first; countToX(v, c) < width; c += step) {
      const x = Math.round(countToX(v, c)) + 0.5;
      g.strokeStyle = "#374151";
      g.beginPath();
      g.moveTo(x, 14);
      g.lineTo(x, HEIGHT);
      g.stroke();
      g.fillStyle = "#9ca3af";
      g.fillText(String(displayCount(c)), x + 2, 2);
    }
    // batas akhir pertunjukan
    const endX = countToX(v, total);
    if (endX < width) {
      g.strokeStyle = "#ef4444";
      g.beginPath();
      g.moveTo(endX + 0.5, 14);
      g.lineTo(endX + 0.5, HEIGHT);
      g.stroke();
    }
    if (track?.peaks) {
      const cols = waveformColumns(track.peaks, PEAKS_PER_SECOND, grid, offset, v, width);
      g.strokeStyle = "#38bdf8";
      g.beginPath();
      for (let x = 0; x < width; x++) {
        const mn = cols[x * 2];
        if (Number.isNaN(mn)) continue;
        g.moveTo(x + 0.5, mid - cols[x * 2 + 1] * amp);
        g.lineTo(x + 0.5, mid - mn * amp - 0.5);
      }
      g.stroke();
    }
  }, [track, grid, offset, v, width, total]);

  // Roda: zoom (Shift = geser). Listener non-passive agar bisa preventDefault.
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const cur = viewRef.current ?? fitView(total, width);
      const rect = el.getBoundingClientRect();
      if (e.shiftKey) setView(panBy(cur, e.deltaY + e.deltaX, total, width));
      else setView(zoomAt(cur, e.clientX - rect.left, Math.exp(-e.deltaY * 0.0015), total, width));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [total, width]);

  const seekFromEvent = (e: React.PointerEvent) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const count = Math.min(total, Math.max(0, xToCount(viewRef.current ?? v, e.clientX - rect.left)));
    getPlaybackController().seek(count);
  };

  const ready = status === "ready";
  const commitOffset = async () => {
    const n = Number(offsetText.replace(",", "."));
    if (!Number.isFinite(n)) return setOffsetText(String(offset));
    setMsg(m.setOffset(n));
  };

  return (
    <div className="flex h-full flex-col gap-2 p-2 text-gray-100">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <button className={btn} disabled={playing} onClick={async () => setMsg(await m.chooseAudio())}>
          {show.audio ? "Ganti audio..." : "Pilih audio..."}
        </button>
        {show.audio && (
          <button className={btn} disabled={playing} onClick={() => setMsg(m.removeAudio())}>
            Hapus
          </button>
        )}
        <span className="font-mono" title={resolvedPath ?? show.audio?.absolutePath ?? ""}>
          {show.audio ? show.audio.fileName : "Belum ada audio (mp3, wav, m4a)"}
        </span>
        <span className="text-gray-400">
          {status === "loading" && "memuat..."}
          {ready && track && `${track.durationSeconds.toFixed(1)} s`}
          {status === "missing" && "FILE HILANG"}
          {status === "error" && "ERROR"}
        </span>
        {(status === "missing" || status === "error") && (
          <button className={btn} onClick={async () => setMsg(await m.relink())}>
            Pilih ulang file...
          </button>
        )}
        {show.audio && (
          <>
            <label className="ml-2 flex items-center gap-1" title="Detik audio di count 1. Positif = audio mulai lebih awal dari count 1.">
              Offset (detik)
              <input
                type="number"
                step={0.01}
                className="w-20 rounded bg-gray-700 px-1 py-0.5"
                value={offsetText}
                disabled={playing}
                onChange={(e) => setOffsetText(e.target.value)}
                onBlur={commitOffset}
                onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
              />
            </label>
            <button className={btn} disabled={!ready || playing} title="Putar dari count 1 selama 6 detik. Nyalakan Metronom untuk membandingkan klik dengan audio." onClick={() => m.previewFromStart(6)}>
              Uji offset
            </button>
            <button
              className={btn}
              disabled={!ready || playing || !track?.peaks}
              title="Perkirakan BPM dan ketukan pertama dari audio (algoritma lokal, hasil bisa meleset; periksa lalu terapkan)"
              onClick={() => {
                const r = track?.peaks ? detectTempo(track.peaks) : null;
                setEst(r);
                setMsg(r ? null : "Ketukan tidak terdeteksi (audio terlalu pendek, diam, atau tanpa ketukan jelas). Atur tempo manual.");
              }}
            >
              Deteksi tempo
            </button>
          </>
        )}
        <button className={btn} onClick={() => setView(null)} title="Tampilkan seluruh pertunjukan">
          Fit
        </button>
      </div>
      {est && (
        <div className="flex flex-wrap items-center gap-2 rounded bg-gray-800 px-2 py-1 text-xs">
          <span>
            Perkiraan <b>{est.bpm} BPM</b>, ketukan pertama di <b>{est.firstBeatSeconds.toFixed(3)} s</b>, keyakinan {Math.round(est.confidence * 100)}%
            {est.confidence < 0.3 && " (rendah, periksa manual)"}
            {show.tempoMap.length > 0 && ". Hanya tempo awal yang diubah; perubahan tempo di tengah lagu tidak disentuh"}
          </span>
          <button
            className={btn}
            disabled={playing}
            title="Atur tempo awal dan offset audio sekaligus (satu langkah undo). Count 1 jatuh di ketukan pertama."
            onClick={() => {
              if (!show.audio) return;
              useEditor.getState().patchShow({ tempo: est.bpm, audio: { ...show.audio, offsetSeconds: est.firstBeatSeconds } });
              setEst(null);
            }}
          >
            Terapkan
          </button>
          <button className={btn} onClick={() => setEst(null)}>Batal</button>
        </div>
      )}
      {(msg || error) && <div className="text-xs text-amber-300">{msg ?? error}</div>}
      <div ref={hostRef} className="relative w-full" style={{ height: HEIGHT }}>
        <canvas
          ref={canvasRef}
          style={{ width, height: HEIGHT, cursor: "pointer", display: "block" }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            seekFromEvent(e);
          }}
          onPointerMove={(e) => e.buttons === 1 && seekFromEvent(e)}
        />
        <div ref={headRef} className="pointer-events-none absolute left-0 top-0 h-full w-px bg-yellow-400" />
      </div>
      <div className="text-[11px] text-gray-500">Roda mouse = zoom, Shift+roda = geser, klik/seret = lompat. Angka = count (mulai 1).</div>
    </div>
  );
}
