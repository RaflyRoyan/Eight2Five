import { rosterToCsv } from "../../core";
import { errorMessage } from "../../store/actions";
import { useEditor } from "../../store/editor";
import { CSV, openTextFile, pickTextSavePath, writeTextTo } from "../../platform/textFiles";
import { useRosterUi } from "./rosterUi";

export async function exportRosterCsv(): Promise<void> {
  const show = useEditor.getState().show;
  try {
    const path = await pickTextSavePath(`${show.name} - performer`, CSV);
    if (!path) return;
    await writeTextTo(path, rosterToCsv(show), CSV);
    useRosterUi.getState().setNotice(`Daftar ${show.performers.length} performer diekspor.`);
  } catch (e) {
    useRosterUi.getState().setNotice(`Gagal ekspor: ${errorMessage(e)}`);
  }
}

export async function importRosterCsv(): Promise<void> {
  try {
    const f = await openTextFile([CSV]);
    if (!f) return;
    const r = useEditor.getState().importRoster(f.text);
    const extra = r.unmatched.length ? `; kode tidak cocok: ${r.unmatched.slice(0, 8).join(", ")}${r.unmatched.length > 8 ? "…" : ""}` : "";
    useRosterUi.getState().setNotice(`${r.matched} performer diperbarui${r.groupsCreated ? `, ${r.groupsCreated} grup baru` : ""}${extra}.`);
  } catch (e) {
    useRosterUi.getState().setNotice(`Gagal impor: ${errorMessage(e)}`);
  }
}
