import { useExport } from "../../store/slots/export";
import { ExportVideoDialog } from "./ExportVideoDialog";

/** Host dialog video (overlay). Dibuka dari menu Berkas → Export video. */
export function ExportVideoHost() {
  const open = useExport((s) => s.dialog === "video");
  const close = useExport((s) => s.closeDialog);
  return open ? <ExportVideoDialog onClose={close} /> : null;
}

/** Nonaktif bila export lain sedang berjalan. */
export const useExportVideoDisabled = () => useExport((s) => s.running !== null && s.running !== "video");
