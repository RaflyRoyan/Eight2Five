import { registerMenuItem } from "../registry";
import { coordinatesToCsv } from "../../core/export-data";
import { errorMessage } from "../../store/actions";
import { useEditor } from "../../store/editor";
import { CSV, pickTextSavePath, writeTextTo } from "../../platform/textFiles";
import { notify, notifyError } from "../../store/slots/notice";

/** Koordinat semua performer dan set sebagai CSV (untuk Excel/Sheets). Hasil dilaporkan lewat toast. */
async function exportCoordinatesCsv(): Promise<void> {
  const show = useEditor.getState().show;
  try {
    const path = await pickTextSavePath(`${show.name} - koordinat`, CSV);
    if (!path) return;
    await writeTextTo(path, coordinatesToCsv(show, { stepPrecision: 0.5 }), CSV);
    notify(`Koordinat ${show.performers.length} performer x ${show.sets.length} set diekspor.`);
  } catch (e) {
    notifyError(`Gagal ekspor koordinat: ${errorMessage(e)}`);
  }
}

registerMenuItem({
  id: "export-coordinates-csv", menu: "file", order: 510, label: "Ekspor koordinat (CSV)…",
  useDisabled: () => useEditor((s) => s.show.performers.length === 0),
  run: () => void exportCoordinatesCsv(),
});
