import { useState } from "react";
import { useExport } from "../../store/slots/export";
import { ExportPdfDialog } from "./ExportPdfDialog";

export function ExportPdfButton() {
  const [open, setOpen] = useState(false);
  const running = useExport((s) => s.running);
  return (
    <>
      <button
        className="rounded bg-gray-700 px-3 py-1 text-sm hover:bg-gray-600 disabled:opacity-40"
        title="Export drill chart / dot book ke PDF"
        disabled={running !== null && running !== "pdf"}
        onClick={() => setOpen(true)}
      >
        Export PDF
      </button>
      {open && <ExportPdfDialog onClose={() => setOpen(false)} />}
    </>
  );
}
