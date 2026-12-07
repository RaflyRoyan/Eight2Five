import { registerCanvasOverlay, registerMenuItem } from "../registry";
import { useExport } from "../../store/slots/export";
import { ExportVideoHost, useExportVideoDisabled } from "./ExportVideoButton";

registerMenuItem({
  id: "export-video", menu: "file", order: 510, label: "Export video MP4…",
  useDisabled: useExportVideoDisabled,
  run: () => useExport.getState().openDialog("video"),
});
registerCanvasOverlay({ id: "export-video-dialog", order: 81, component: ExportVideoHost });

export { probeVideoSupport } from "./probe";
export type { VideoSupportReport } from "./probe";
