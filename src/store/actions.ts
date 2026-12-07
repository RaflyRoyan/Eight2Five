import { confirmDiscardChanges, openDrillFile, saveDrillFile } from "../platform/files";
import { selectIsDirty, useEditor } from "./editor";

const dirty = () => selectIsDirty(useEditor.getState());

export const errorMessage = (e: unknown): string => (e instanceof Error ? e.message : String(e));

/** Callback error diisi App agar UI menampilkan pesan. */
let reportError: (msg: string) => void = (m) => console.error(m);
export const setErrorReporter = (fn: (msg: string) => void) => (reportError = fn);

export async function newDocument(): Promise<void> {
  if (dirty() && !(await confirmDiscardChanges())) return;
  useEditor.getState().newShow();
}

export async function openDocument(): Promise<void> {
  if (dirty() && !(await confirmDiscardChanges())) return;
  try {
    const f = await openDrillFile();
    if (f) useEditor.getState().loadShow(f.show, f.path);
  } catch (e) {
    reportError(`Gagal membuka file: ${errorMessage(e)}`);
  }
}

export async function saveDocument(saveAs = false): Promise<boolean> {
  const { show, filePath, markSaved } = useEditor.getState();
  try {
    const path = await saveDrillFile(show, saveAs ? null : filePath);
    if (!path) return false;
    markSaved(path);
    return true;
  } catch (e) {
    reportError(`Gagal menyimpan file: ${errorMessage(e)}`);
    return false;
  }
}
