import { MAX_SPEED, MIN_SPEED } from "../../core/playback/clock";
import { usePlayback } from "../../store/slots/playback";
import { getPlaybackController } from "./controller";

const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2].filter((s) => s >= MIN_SPEED && s <= MAX_SPEED);
const btn = (active = false) =>
  `rounded px-3 py-1 text-sm ${active ? "bg-blue-600 text-white" : "bg-gray-700 hover:bg-gray-600"}`;

export function PlaybackToolbar() {
  const status = usePlayback((s) => s.status);
  const speed = usePlayback((s) => s.speed);
  const loop = usePlayback((s) => s.loop);
  const metronome = usePlayback((s) => s.metronome);
  const c = getPlaybackController();
  const playing = status === "playing";

  return (
    <div className="flex items-center gap-2">
      <button className={btn(playing)} title="Putar / jeda (Spasi)" onClick={() => c.toggle()}>
        {playing ? "Jeda" : "Putar"}
      </button>
      <button className={btn()} title="Berhenti dan kembali ke count 1" onClick={() => c.stop()} disabled={status === "stopped"}>
        Stop
      </button>
      <label className="flex items-center gap-1 text-sm text-gray-300" title="Kecepatan playback">
        <select
          className="rounded bg-gray-700 px-1 py-1 text-sm text-gray-100"
          value={speed}
          onChange={(e) => c.setSpeed(Number(e.target.value))}
        >
          {SPEEDS.map((s) => (
            <option key={s} value={s}>
              {s}x
            </option>
          ))}
        </select>
      </label>
      <button className={btn(loop)} title="Ulangi (loop)" onClick={() => c.setLoop(!loop)}>
        Loop
      </button>
      <button className={btn(metronome.enabled)} title="Metronom" onClick={() => c.setMetronome({ enabled: !metronome.enabled })}>
        Metronom
      </button>
      <input
        type="range"
        min={0}
        max={1}
        step={0.05}
        value={metronome.volume}
        title="Volume metronom"
        className="w-16"
        onChange={(e) => c.setMetronome({ volume: Number(e.target.value) })}
      />
    </div>
  );
}
