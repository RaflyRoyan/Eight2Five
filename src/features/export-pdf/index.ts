import { registerCanvasOverlay, registerMenuItem } from "../registry";
import { useExport } from "../../store/slots/export";
import { ExportPdfHost, useExportPdfDisabled } from "./ExportPdfButton";

registerMenuItem({
  id: "export-pdf", menu: "file", order: 500, label: "Export PDF…", separatorBefore: true,
  useDisabled: useExportPdfDisabled,
  run: () => useExport.getState().openDialog("pdf"),
});
registerCanvasOverlay({ id: "export-pdf-dialog", order: 80, component: ExportPdfHost });
