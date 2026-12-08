import { buildViewerHtml } from "../../core";
import { bytesToBase64 } from "../../core/viewer/base64";
import { audioFiles } from "../../platform/audioFiles";
import { HTML, pickTextSavePath, writeTextTo } from "../../platform/textFiles";
import { errorMessage } from "../../store/actions";
import { useEditor } from "../../store/editor";
import { useAudio } from "../../store/slots/audio";
import { notify, notifyError } from "../../store/slots/notice";

const MIME: Record<string, string> = { mp3: "audio/mpeg", wav: "audio/wav", m4a: "audio/mp4", aac: "audio/aac", ogg: "audio/ogg" };

/** Simpan viewer HTML mandiri. `withAudio`: musik show ikut ditanam (file jauh lebih besar). */
export async function exportViewer(withAudio: boolean): Promise<void> {
  const show = useEditor.getState().show;
  try {
    let audio: { dataUrl: string; offsetSeconds: number } | undefined;
    if (withAudio) {
      const st = useAudio.getState();
      if (!show.audio || st.status !== "ready" || !st.resolvedPath) {
        notifyError("Musik belum siap (pilih atau relink audio di tab Waveform dulu).");
        return;
      }
      const bytes = await audioFiles.readBytes(st.resolvedPath);
      const ext = (st.resolvedPath.split(".").pop() ?? "").toLowerCase();
      audio = { dataUrl: `data:${MIME[ext] ?? "audio/mpeg"};base64,${bytesToBase64(bytes)}`, offsetSeconds: show.audio.offsetSeconds };
    }
    const path = await pickTextSavePath(`${show.name} - viewer`, HTML);
    if (!path) return;
    const html = buildViewerHtml(show, { showGrid: true, audio });
    await writeTextTo(path, html, HTML);
    notify(`Viewer disimpan (${(html.length / 1024 / 1024).toFixed(1)} MB${audio ? ", dengan musik" : ""}). Buka file HTML di browser mana pun.`);
  } catch (e) {
    notifyError(`Gagal membuat viewer: ${errorMessage(e)}`);
  }
}
