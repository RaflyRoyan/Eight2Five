import { useMemo } from "react";
import { showEndCount } from "../../core/playback/positionAt";
import { createTempoMap, displayCount, formatBarBeat, markAtCount } from "../../core/tempo";
import { useEditor } from "../../store/editor";
import { usePlayback } from "../../store/slots/playback";
import { getPlaybackController } from "./controller";

/** HUD di atas kanvas: slider scrub + count/birama (1-based, D15). `count` dari store di-throttle ~10 Hz. */
export function PlaybackOverlay() {
  const count = usePlayback((s) => s.count);
  const status = usePlayback((s) => s.status);
  const tempo = useEditor((s) => s.show.tempo);
  const timeSignature = useEditor((s) => s.show.timeSignature);
  const tempoMap = useEditor((s) => s.show.tempoMap);
  const sets = useEditor((s) => s.show.sets);
  const marks = useEditor((s) => s.show.rehearsalMarks);

  const grid = useMemo(() => createTempoMap({ tempo, timeSignature, tempoMap }), [tempo, timeSignature, tempoMap]);
  const end = useMemo(() => showEndCount({ sets }), [sets]);
  const bb = grid.barBeatAt(count);
  const mark = markAtCount({ rehearsalMarks: marks }, count);

  return (
    <div className="absolute left-1/2 top-3 flex w-[28rem] max-w-[90%] -translate-x-1/2 flex-col gap-1 rounded-lg border border-gray-600/60 bg-gray-900/80 px-3 py-2 text-xs text-gray-100 shadow-lg backdrop-blur">
      <input
        type="range"
        min={0}
        max={end}
        step={0.05}
        value={Math.min(count, end)}
        disabled={end <= 0}
        aria-label="Scrub playback" className="w-full accent-blue-500"
        onChange={(e) => getPlaybackController().scrubTo(Number(e.target.value))}
      />
      <div className="flex justify-between font-mono">
        <span>Count {displayCount(count)} / {displayCount(end)}</span>
        <span>{formatBarBeat(bb)}</span>
        <span>{Math.round(grid.bpmAt(count))} bpm</span>
        {mark && <span>[{mark.name}]</span>}
        <span className="text-gray-400">{status}</span>
      </div>
    </div>
  );
}
