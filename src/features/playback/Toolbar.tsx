import { MAX_SPEED, MIN_SPEED } from "../../core/playback/clock";
import { ChipButton, IconButton } from "../../components/ui";
import { usePlayback } from "../../store/slots/playback";
import { getPlaybackController } from "./controller";

const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2].filter((s) => s >= MIN_SPEED && s <= MAX_SPEED);

/** Kontrol transport (didaftarkan sebagai transport item, bukan toolbar atas). */
export function PlaybackToolbar() {
  const status = usePlayback((s) => s.status);
  const speed = usePlayback((s) => s.speed);
  const loop = usePlayback((s) => s.loop);
  const metronome = usePlayback((s) => s.metronome);
  const c = getPlaybackController();
  const playing = status === "playing";

  return (
    <div className="flex items-center gap-2">
      <IconButton icon={playing ? "pause" : "play"} label={playing ? "Jeda (Spasi)" : "Putar (Spasi)"} active={playing} onClick={() => c.toggle()} />
      <IconButton icon="stop" label="Berhenti dan kembali ke count 1" disabled={status === "stopped"} onClick={() => c.stop()} />
      <select
        aria-label="Kecepatan playback"
        title="Kecepatan playback"
        className="h-8 rounded-md border border-gray-600 bg-gray-900 px-1.5 text-xs text-gray-100"
        value={speed}
        onChange={(e) => c.setSpeed(Number(e.target.value))}
      >
        {SPEEDS.map((s) => (
          <option key={s} value={s}>
            {s}x
          </option>
        ))}
      </select>
      <div className="mx-1 h-5 w-px bg-gray-600" />
      <ChipButton icon="loop" label="Loop" title="Ulangi (loop)" active={loop} onClick={() => c.setLoop(!loop)} />
      <ChipButton icon="metronome" label="Metronom" active={metronome.enabled} onClick={() => c.setMetronome({ enabled: !metronome.enabled })} />
      <input
        type="range"
        min={0}
        max={1}
        step={0.05}
        value={metronome.volume}
        aria-label="Volume metronom"
        title="Volume metronom"
        className="w-20 accent-blue-500"
        onChange={(e) => c.setMetronome({ volume: Number(e.target.value) })}
      />
    </div>
  );
}
