import { useState } from "react";
import { useExport } from "../../store/slots/export";
import { ExportVideoDialog } from "./ExportVideoDialog";

export function ExportVideoButton() {
  const [open, setOpen] = useState(false);
  const running = useExport((s) => s.running);
  return (
    <>
      <button
        className="rounded bg-gray-700 px-3 py-1 text-sm hover:bg-gray-600 disabled:opacity-40"
        title="Export show ke video MP4"
        disabled={running !== null && running !== "video"}
        onClick={() => setOpen(true)}
      >
        Export video
      </button>
      {open && <ExportVideoDialog onClose={() => setOpen(false)} />}
    </>
  );
}
