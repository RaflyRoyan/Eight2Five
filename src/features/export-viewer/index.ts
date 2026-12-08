import { useAudio } from "../../store/slots/audio";
import { useEditor } from "../../store/editor";
import { registerMenuItem } from "../registry";
import { exportViewer } from "./runExport";

registerMenuItem({
  id: "export-viewer", menu: "file", order: 520, label: "Export viewer HTML (tanpa musik)…",
  useDisabled: () => useEditor((s) => s.show.performers.length === 0),
  run: () => void exportViewer(false),
});
registerMenuItem({
  id: "export-viewer-audio", menu: "file", order: 521, label: "Export viewer HTML (dengan musik)…",
  useDisabled: () => useAudio((s) => s.status !== "ready") || useEditor((s) => s.show.performers.length === 0),
  run: () => void exportViewer(true),
});
