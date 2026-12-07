import { lazy, Suspense, useEffect, useState } from "react";
import { FieldCanvas } from "./components/FieldCanvas";
import { PropertiesPanel } from "./components/PropertiesPanel";
import { BottomPanel } from "./components/BottomPanel";
import "./features";
import { MenuBar } from "./components/MenuBar";
import { ToolRail } from "./components/ToolRail";
import { TransportBar } from "./components/TransportBar";
import { registerCloseGuard, setWindowTitle } from "./platform/files";
import { newDocument, openDocument, saveDocument, setErrorReporter } from "./store/actions";
import { selectIsDirty, useEditor } from "./store/editor";
import { useUi } from "./store/ui";

// Hanya ada di dev; di build produksi cabang ini dibuang oleh Vite (import.meta.env.DEV = false).
const PerfPanel = import.meta.env.DEV ? lazy(() => import("./dev/PerfPanel")) : null;

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement;

export default function App() {
  const [error, setError] = useState<string | null>(null);
  const dirty = useEditor(selectIsDirty);
  const name = useEditor((s) => s.show.name);

  useEffect(() => {
    setErrorReporter(setError);
  }, []);

  useEffect(() => {
    setWindowTitle(`${dirty ? "● " : ""}${name} — Drill Designer`).catch(() => {});
  }, [dirty, name]);

  useEffect(() => {
    let off: (() => void) | undefined;
    let cancelled = false;
    registerCloseGuard(() => selectIsDirty(useEditor.getState())).then((fn) => {
      if (cancelled) fn();
      else off = fn;
    });
    return () => {
      cancelled = true;
      off?.();
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      const ed = useEditor.getState();
      if (mod && k === "s") {
        e.preventDefault();
        void saveDocument(e.shiftKey);
      } else if (mod && k === "o") {
        e.preventDefault();
        void openDocument();
      } else if (mod && k === "n") {
        e.preventDefault();
        void newDocument();
      } else if (isTyping(e.target)) {
        return; // biarkan undo/hapus native di input teks
      } else if (mod && k === "z" && !e.shiftKey) {
        e.preventDefault();
        ed.undo();
      } else if (mod && (k === "y" || (k === "z" && e.shiftKey))) {
        e.preventDefault();
        ed.redo();
      } else if (e.key === "Delete" || e.key === "Backspace") {
        ed.deleteSelected();
      } else if (!mod && !e.altKey && k === "g") {
        useUi.getState().toggleGrid();
      } else if (e.key === "Escape") {
        useUi.getState().setTool("select");
        ed.setSelection([]);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="flex h-full flex-col">
      <MenuBar />
      {error && (
        <div role="alert" className="flex items-center justify-between bg-red-900/70 px-3 py-1 text-sm text-red-100">
          <span>{error}</span>
          <button onClick={() => setError(null)} aria-label="Tutup pesan" className="rounded px-2 hover:bg-red-800">✕</button>
        </div>
      )}
      <div className="flex min-h-0 flex-1">
        <ToolRail />
        <main className="min-w-0 flex-1">
          <FieldCanvas />
        </main>
        <PropertiesPanel />
      </div>
      <TransportBar />
      <BottomPanel />
      {PerfPanel && (
        <Suspense fallback={null}>
          <PerfPanel />
        </Suspense>
      )}
    </div>
  );
}
