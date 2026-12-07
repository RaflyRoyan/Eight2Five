import type { ReactNode } from "react";
import { newDocument, openDocument, saveDocument } from "../store/actions";
import { selectIsDirty, useEditor } from "../store/editor";
import { useRegistry } from "../features/registry";
import { useUi } from "../store/ui";

function Btn(props: { onClick: () => void; children: ReactNode; title?: string; active?: boolean; disabled?: boolean }) {
  return (
    <button
      onClick={props.onClick}
      title={props.title}
      disabled={props.disabled}
      className={`rounded px-3 py-1 text-sm disabled:opacity-40 ${
        props.active ? "bg-blue-600 text-white" : "bg-gray-700 hover:bg-gray-600"
      }`}
    >
      {props.children}
    </button>
  );
}

const Sep = () => <div className="mx-1 h-5 w-px bg-gray-600" />;

export function Toolbar() {
  const dirty = useEditor(selectIsDirty);
  const name = useEditor((s) => s.show.name);
  const filePath = useEditor((s) => s.filePath);
  const canUndo = useEditor((s) => s.past.length > 0);
  const canRedo = useEditor((s) => s.future.length > 0);
  const selCount = useEditor((s) => s.selection.length);
  const { tool, setTool, requestFit, requestZoom } = useUi();
  const ed = useEditor.getState;
  const extra = useRegistry((s) => s.toolbarItems);

  return (
    <div className="flex items-center gap-2 border-b border-gray-700 bg-gray-800 px-3 py-2">
      <Btn onClick={newDocument} title="Baru (Ctrl+N)">Baru</Btn>
      <Btn onClick={openDocument} title="Buka (Ctrl+O)">Buka</Btn>
      <Btn onClick={() => saveDocument()} title="Simpan (Ctrl+S)">Simpan</Btn>
      <Btn onClick={() => saveDocument(true)} title="Simpan sebagai">Simpan Sbg</Btn>
      <Sep />
      <Btn onClick={() => ed().undo()} disabled={!canUndo} title="Undo (Ctrl+Z)">Undo</Btn>
      <Btn onClick={() => ed().redo()} disabled={!canRedo} title="Redo (Ctrl+Y)">Redo</Btn>
      <Sep />
      <Btn onClick={() => setTool("select")} active={tool === "select"} title="Pilih / geser (Esc)">Pilih</Btn>
      <Btn onClick={() => setTool(tool === "add" ? "select" : "add")} active={tool === "add"} title="Klik kanvas untuk menambah performer">
        + Performer
      </Btn>
      <Btn onClick={() => ed().deleteSelected()} disabled={selCount === 0} title="Hapus (Delete)">Hapus{selCount ? ` (${selCount})` : ""}</Btn>
      <Sep />
      <Btn onClick={() => requestZoom(1.25)} title="Zoom in">+</Btn>
      <Btn onClick={() => requestZoom(0.8)} title="Zoom out">−</Btn>
      <Btn onClick={requestFit} title="Fit ke jendela">Fit</Btn>
      {extra.length > 0 && <Sep />}
      {extra.map((i) => (
        <i.component key={i.id} />
      ))}
      <div className="ml-auto flex items-center gap-2 text-sm text-gray-300">
        <span title={filePath ?? "Belum pernah disimpan"}>{name}</span>
        {dirty ? <span className="rounded bg-amber-500/20 px-2 py-0.5 text-amber-400">● belum disimpan</span> : <span className="text-gray-500">tersimpan</span>}
      </div>
    </div>
  );
}
