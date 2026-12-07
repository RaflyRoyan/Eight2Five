import { registerMenuItem } from "../features/registry";
import { newDocument, openDocument, saveDocument } from "../store/actions";
import { useEditor } from "../store/editor";
import { useUi } from "../store/ui";

/** Menu bawaan. Menu fitur (export, dst.) didaftarkan oleh paketnya sendiri. */
registerMenuItem({ id: "file-new", menu: "file", order: 10, label: "Baru", shortcut: "Ctrl+N", run: () => void newDocument() });
registerMenuItem({ id: "file-open", menu: "file", order: 20, label: "Buka…", shortcut: "Ctrl+O", run: () => void openDocument() });
registerMenuItem({ id: "file-save", menu: "file", order: 30, label: "Simpan", shortcut: "Ctrl+S", separatorBefore: true, run: () => void saveDocument() });
registerMenuItem({ id: "file-save-as", menu: "file", order: 40, label: "Simpan sebagai…", shortcut: "Ctrl+Shift+S", run: () => void saveDocument(true) });

registerMenuItem({
  id: "edit-undo", menu: "edit", order: 10, label: "Urungkan", shortcut: "Ctrl+Z",
  useDisabled: () => useEditor((s) => s.past.length === 0),
  run: () => useEditor.getState().undo(),
});
registerMenuItem({
  id: "edit-redo", menu: "edit", order: 20, label: "Ulangi", shortcut: "Ctrl+Y",
  useDisabled: () => useEditor((s) => s.future.length === 0),
  run: () => useEditor.getState().redo(),
});
registerMenuItem({
  id: "edit-delete", menu: "edit", order: 30, label: "Hapus terpilih", shortcut: "Del", separatorBefore: true,
  useDisabled: () => useEditor((s) => s.selection.length === 0),
  run: () => useEditor.getState().deleteSelected(),
});

registerMenuItem({ id: "view-zoom-in", menu: "view", order: 10, label: "Perbesar", run: () => useUi.getState().requestZoom(1.25) });
registerMenuItem({ id: "view-zoom-out", menu: "view", order: 20, label: "Perkecil", run: () => useUi.getState().requestZoom(0.8) });
registerMenuItem({ id: "view-fit", menu: "view", order: 30, label: "Sesuaikan ke jendela", run: () => useUi.getState().requestFit() });
registerMenuItem({
  id: "view-grid", menu: "view", order: 5, label: "Grid", shortcut: "G",
  useLabel: () => (useUi((s) => s.grid) ? "Sembunyikan grid" : "Tampilkan grid"),
  run: () => useUi.getState().toggleGrid(),
});
