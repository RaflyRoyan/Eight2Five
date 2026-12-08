import { rosterToCsv } from "../../core";
import { errorMessage } from "../../store/actions";
import { useEditor } from "../../store/editor";
import { CSV, openTextFile, pickTextSavePath, writeTextTo } from "../../platform/textFiles";
import { notify, notifyError } from "../../store/slots/notice";

export async function exportRosterCsv(): Promise<void> {
  const show = useEditor.getState().show;
  try {
    const path = await pickTextSavePath(`${show.name} - performer`, CSV);
    if (!path) return;
    await writeTextTo(path, rosterToCsv(show), CSV);
    notify(`Daftar ${show.performers.length} performer diekspor.`);
  } catch (e) {
    notifyError(`Gagal ekspor: ${errorMessage(e)}`);
  }
}

export async function importRosterCsv(): Promise<void> {
  try {
    const f = await openTextFile([CSV]);
    if (!f) return;
    const r = useEditor.getState().importRoster(f.text);
    const extra = r.unmatched.length ? `; kode tidak cocok: ${r.unmatched.slice(0, 8).join(", ")}${r.unmatched.length > 8 ? "…" : ""}` : "";
    notify(`${r.matched} performer diperbarui${r.groupsCreated ? `, ${r.groupsCreated} grup baru` : ""}${extra}.`);
  } catch (e) {
    notifyError(`Gagal impor: ${errorMessage(e)}`);
  }
}
