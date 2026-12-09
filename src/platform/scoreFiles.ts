/**
 * Buka berkas partitur (MuseScore, MusicXML, PDF, Sibelius) lewat dialog native. UI tidak memanggil Tauri langsung.
 * Izin: dialog open + fs read-file (sudah ada). Di luar Tauri: <input type=file>.
 */
import { open } from "@tauri-apps/plugin-dialog";
import { readFile } from "@tauri-apps/plugin-fs";
import { SCORE_EXTENSIONS } from "../core/score";
import { isTauri } from "./files";

export interface PickedScore {
  name: string;
  bytes: Uint8Array;
}

/** Null = dibatalkan. */
export async function pickScoreFile(): Promise<PickedScore | null> {
  if (!isTauri()) {
    return new Promise((resolve) => {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = SCORE_EXTENSIONS.map((e) => `.${e}`).join(",");
      input.onchange = async () => {
        const f = input.files?.[0];
        resolve(f ? { name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) } : null);
      };
      input.oncancel = () => resolve(null);
      input.click();
    });
  }
  const path = await open({
    multiple: false,
    directory: false,
    filters: [
      { name: "Partitur", extensions: [...SCORE_EXTENSIONS] },
    ],
  });
  if (typeof path !== "string") return null;
  return { name: path.split(/[\\/]/).pop() ?? path, bytes: await readFile(path) };
}
