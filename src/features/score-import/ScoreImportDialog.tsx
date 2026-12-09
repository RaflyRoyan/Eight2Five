import { useMemo, useState } from "react";
import { buildTiming, type ScoreTiming } from "../../core/score";
import { newId } from "../../core/ops";
import type { TimeSignature } from "../../core/model";
import { isValidBpm } from "../../core/tempo";
import { useEditor } from "../../store/editor";
import { isEditingLocked } from "../../store/slots/playback";
import { notify } from "../../store/slots/notice";
import { useScoreImport } from "../../store/slots/scoreImport";

const tsText = (t: TimeSignature) => `${t.beats}/${t.unit}`;

export function ScoreImportDialog() {
  const { open, fileName, data, close } = useScoreImport();
  if (!open || !data) return null;
  return <Body key={fileName} fileName={fileName} data={data} close={close} />;
}

function Body({ fileName, data, close }: { fileName: string; data: NonNullable<ReturnType<typeof useScoreImport.getState>["data"]>; close(): void }) {
  const show = useEditor((s) => s.show);
  const [expand, setExpand] = useState(true);
  const [withMarks, setWithMarks] = useState(true);
  const [pdfTempo, setPdfTempo] = useState(data.kind === "pdf" ? String(data.hints.tempos[0] ?? show.tempo) : "");
  const [pdfTs, setPdfTs] = useState(data.kind === "pdf" ? tsText(data.hints.timeSignatures[0] ?? show.timeSignature) : "");

  const built = useMemo<{ timing: ScoreTiming | null; error: string | null }>(() => {
    try {
      if (data.kind === "score") return { timing: buildTiming(data.parsed, { expandRepeats: expand }), error: null };
      const m = /^\s*(\d{1,2})\s*\/\s*(\d{1,2})\s*$/.exec(pdfTs);
      const bpm = Number(pdfTempo);
      if (!m || Number(m[1]) < 1 || Number(m[2]) < 1) return { timing: null, error: "Birama harus berbentuk 4/4." };
      if (!isValidBpm(bpm)) return { timing: null, error: "Tempo harus 20-300." };
      return {
        timing: {
          tempo: bpm, timeSignature: { beats: Number(m[1]), unit: Number(m[2]) }, tempoMap: [], rehearsalMarks: [],
          totalCounts: 0, bars: 0, pickupCounts: 0, partial: true, warnings: [],
        },
        error: null,
      };
    } catch (e) {
      return { timing: null, error: e instanceof Error ? e.message : String(e) };
    }
  }, [data, expand, pdfTempo, pdfTs]);

  const t = built.timing;
  const locked = isEditingLocked();
  const hasRepeats = data.kind === "score" && data.parsed.measures.some((m) => m.repeatEnd);
  const showCounts = show.sets.reduce((s, x) => s + x.durationCounts, 0);

  const apply = () => {
    if (!t) return;
    const patch: Parameters<ReturnType<typeof useEditor.getState>["patchShow"]>[0] = {
      tempo: t.tempo,
      timeSignature: t.timeSignature,
      tempoMap: t.partial ? [] : t.tempoMap,
    };
    if (!t.partial && withMarks && t.rehearsalMarks.length) patch.rehearsalMarks = t.rehearsalMarks.map((m) => ({ id: newId("rm"), name: m.name, count: m.count }));
    useEditor.getState().patchShow(patch);
    notify(`Tempo ${t.tempo} dan birama ${tsText(t.timeSignature)} diterapkan${t.tempoMap.length ? `, ${t.tempoMap.length} perubahan tempo` : ""}. Ctrl+Z untuk membatalkan.`);
    close();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" role="dialog" aria-modal="true">
      <div className="max-h-[90vh] w-[480px] overflow-y-auto rounded-lg border border-gray-600 bg-gray-800 p-4 text-sm text-gray-100">
        <h2 className="mb-1 text-base font-semibold">Impor dari partitur</h2>
        <p className="mb-3 truncate text-gray-400">{fileName}</p>

        {data.kind === "pdf" && (
          <div className="mb-3 rounded border border-amber-500/50 bg-amber-500/10 p-2 text-amber-200">
            PDF hanya berisi gambar not, jadi struktur birama tidak bisa dibaca. Hanya teks tempo yang terdeteksi; periksa dan koreksi nilainya.
            Untuk birama lengkap, ekspor partitur sebagai MusicXML atau pakai berkas MuseScore.
            {data.hints.tempos.length === 0 && " Tidak ada tempo terdeteksi."}
          </div>
        )}

        {data.kind === "pdf" && (
          <div className="mb-3 flex gap-3">
            <label className="flex flex-col gap-1">
              Tempo (count/menit)
              <input className="w-28 rounded bg-gray-700 px-2 py-1" value={pdfTempo} onChange={(e) => setPdfTempo(e.target.value)} list="pdf-tempos" />
              <datalist id="pdf-tempos">{data.hints.tempos.map((v) => <option key={v} value={v} />)}</datalist>
            </label>
            <label className="flex flex-col gap-1">
              Birama
              <input className="w-28 rounded bg-gray-700 px-2 py-1" value={pdfTs} onChange={(e) => setPdfTs(e.target.value)} list="pdf-ts" />
              <datalist id="pdf-ts">{data.hints.timeSignatures.map((v) => <option key={tsText(v)} value={tsText(v)} />)}</datalist>
            </label>
          </div>
        )}

        {built.error && <p className="mb-3 text-red-300">{built.error}</p>}

        {t && !t.partial && (
          <dl className="mb-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
            <dt className="text-gray-400">Tempo awal</dt><dd>{t.tempo} count/menit, birama {tsText(t.timeSignature)}</dd>
            <dt className="text-gray-400">Panjang</dt><dd>{t.bars} birama = {t.totalCounts} count{t.pickupCounts ? ` (anakrusis ${t.pickupCounts} ketukan di depan)` : ""}</dd>
            <dt className="text-gray-400">Show sekarang</dt>
            <dd className={showCounts !== t.totalCounts ? "text-amber-300" : ""}>{showCounts} count{showCounts !== t.totalCounts ? " (beda dengan partitur; atur durasi set)" : " (sama)"}</dd>
            <dt className="text-gray-400">Perubahan</dt>
            <dd>
              {t.tempoMap.length === 0 ? "tidak ada" : (
                <ul className="max-h-28 overflow-y-auto">
                  {t.tempoMap.map((c) => (
                    <li key={c.count}>count {c.count + 1}: {c.bpm}{c.timeSignature ? `, ${tsText(c.timeSignature)}` : ""}</li>
                  ))}
                </ul>
              )}
            </dd>
            <dt className="text-gray-400">Rehearsal mark</dt><dd>{t.rehearsalMarks.length ? t.rehearsalMarks.map((m) => `${m.name} (count ${m.count + 1})`).join(", ") : "tidak ada"}</dd>
          </dl>
        )}

        {t && t.warnings.length > 0 && (
          <ul className="mb-3 list-disc pl-5 text-amber-300">{t.warnings.map((w, i) => <li key={i}>{w}</li>)}</ul>
        )}

        <div className="mb-3 flex flex-col gap-1">
          {hasRepeats && (
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={expand} onChange={(e) => setExpand(e.target.checked)} />
              Ikuti repeat dan volta (hitung birama sesuai urutan main)
            </label>
          )}
          {t && !t.partial && t.rehearsalMarks.length > 0 && (
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={withMarks} onChange={(e) => setWithMarks(e.target.checked)} />
              Ganti rehearsal mark dengan dari partitur{show.rehearsalMarks.length ? ` (${show.rehearsalMarks.length} yang ada akan hilang)` : ""}
            </label>
          )}
        </div>

        <p className="mb-3 text-gray-400">Tempo dan perubahan tempo di show diganti. Satu langkah undo.</p>
        {locked && <p className="mb-3 text-red-300">Hentikan playback dulu.</p>}
        <div className="flex justify-end gap-2">
          <button className="rounded bg-gray-700 px-3 py-1 hover:bg-gray-600" onClick={close}>Batal</button>
          <button className="rounded bg-blue-600 px-3 py-1 hover:bg-blue-500 disabled:opacity-40" disabled={!t || locked} onClick={apply}>Terapkan</button>
        </div>
      </div>
    </div>
  );
}
