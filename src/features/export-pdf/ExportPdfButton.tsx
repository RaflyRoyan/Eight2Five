import { useExport } from "../../store/slots/export";
import { ExportPdfDialog } from "./ExportPdfDialog";

/** Host dialog PDF (overlay). Dibuka dari menu Berkas → Export PDF. */
export function ExportPdfHost() {
  const open = useExport((s) => s.dialog === "pdf");
  const close = useExport((s) => s.closeDialog);
  return open ? <ExportPdfDialog onClose={close} /> : null;
}

/** Nonaktif bila export lain sedang berjalan. */
export const useExportPdfDisabled = () => useExport((s) => s.running !== null && s.running !== "pdf");
