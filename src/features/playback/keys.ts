import { getPlaybackController } from "./controller";

const TEXT_INPUT = new Set(["text", "search", "email", "url", "tel", "password", "number", "date", "time", "datetime-local", "month", "week"]);

/** True bila Spasi di elemen ini punya arti sendiri (mengetik, tombol, dropdown). */
export function isSpaceReserved(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || !el.tagName) return false;
  const tag = el.tagName;
  if (tag === "TEXTAREA" || tag === "SELECT" || tag === "BUTTON") return true;
  if (tag === "INPUT") return TEXT_INPUT.has((el as HTMLInputElement).type || "text");
  return el.isContentEditable === true;
}

/**
 * Spasi = putar/jeda. Dijalankan saat keyup, dan dibatalkan bila ada klik/drag mouse selama Spasi ditahan,
 * agar Space+drag (geser kanvas) tidak ikut memutar playback.
 */
export function installPlaybackKeys(): () => void {
  let down = false;
  let used = false;
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.code !== "Space" || e.repeat) return;
    if (isSpaceReserved(e.target)) return;
    down = true;
    used = false;
  };
  const onMouseDown = () => {
    if (down) used = true;
  };
  const onKeyUp = (e: KeyboardEvent) => {
    if (e.code !== "Space" || !down) return;
    down = false;
    if (!used) getPlaybackController().toggle();
  };
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("mousedown", onMouseDown, true);
  return () => {
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
    window.removeEventListener("mousedown", onMouseDown, true);
  };
}
