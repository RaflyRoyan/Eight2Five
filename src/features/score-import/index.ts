import { readScoreFile } from "../../core/score";
import { pickScoreFile } from "../../platform/scoreFiles";
import { errorMessage } from "../../store/actions";
import { notifyError } from "../../store/slots/notice";
import { useScoreImport } from "../../store/slots/scoreImport";
import { registerCanvasOverlay, registerMenuItem } from "../registry";
import { ScoreImportDialog } from "./ScoreImportDialog";

async function importScore(): Promise<void> {
  try {
    const f = await pickScoreFile();
    if (!f) return;
    useScoreImport.getState().show(f.name, await readScoreFile(f.name, f.bytes));
  } catch (e) {
    notifyError(`Gagal membaca partitur: ${errorMessage(e)}`);
  }
}

registerMenuItem({
  id: "import-score", menu: "file", order: 450, label: "Impor tempo dan birama dari partitur…", separatorBefore: true,
  run: () => void importScore(),
});
registerCanvasOverlay({ id: "score-import-dialog", order: 81, component: ScoreImportDialog });
