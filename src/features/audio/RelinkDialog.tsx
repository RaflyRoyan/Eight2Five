import { useState } from "react";
import { useEditor } from "../../store/editor";
import { useAudio } from "../../store/slots/audio";
import { getAudioManager } from "./instance";

/** Dialog modal bila file audio hilang / izin baca ditolak. Menutup tidak menghapus referensi; relink bisa dari tab Waveform. */
export function AudioRelinkDialog() {
  const prompt = useAudio((s) => s.relinkPrompt);
  const status = useAudio((s) => s.status);
  const error = useAudio((s) => s.error);
  const ref = useEditor((s) => s.show.audio);
  const [msg, setMsg] = useState<string | null>(null);
  if (!prompt || !ref || (status !== "missing" && status !== "error")) return null;
  const m = getAudioManager();
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" role="dialog" aria-modal="true">
      <div className="w-[28rem] max-w-[90%] rounded bg-gray-800 p-4 text-sm text-gray-100 shadow-lg">
        <h2 className="mb-2 text-base font-semibold">File audio tidak bisa dibuka</h2>
        <p className="mb-1">
          <span className="font-mono">{ref.fileName}</span>
        </p>
        <p className="mb-3 text-gray-300">{error ?? "File tidak ditemukan."}</p>
        {msg && <p className="mb-2 text-amber-300">{msg}</p>}
        <div className="flex justify-end gap-2">
          <button className="rounded bg-gray-700 px-3 py-1 hover:bg-gray-600" onClick={() => m.dismissRelink()}>
            Nanti
          </button>
          <button className="rounded bg-blue-600 px-3 py-1 text-white hover:bg-blue-500" onClick={async () => setMsg(await m.relink())}>
            Pilih ulang file...
          </button>
        </div>
      </div>
    </div>
  );
}
