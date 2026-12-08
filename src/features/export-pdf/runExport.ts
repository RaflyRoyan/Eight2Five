import type { ExportOptions } from "../../core/contracts";
import type { Show } from "../../core/model";
import { createExportPlan, ExportOptionsError } from "../../core/export-data";
import { pickPdfSavePath, safeFileName, writeBinaryFile } from "../../platform/exportFiles";
import { useExport } from "../../store/slots/export";
import { ExportCancelledError, renderPdf } from "./renderPdf";

export type ExportOutcome = { status: "saved"; path: string; pages: number } | { status: "cancelled" } | { status: "error"; message: string };

const KIND_SUFFIX = { "drill-chart": "drill-chart", "dot-book": "dot-book", binder: "binder", "production-sheet": "lembar-produksi" } as const;

export function defaultPdfName(show: Show, options: ExportOptions): string {
  return `${safeFileName(show.name, "show")}-${KIND_SUFFIX[options.kind]}.pdf`;
}

/** Alur lengkap: validasi -> dialog simpan -> render per halaman (progres/batal) -> tulis berkas. Tidak melempar; error masuk useExport.error. */
export async function runPdfExport(show: Show, options: ExportOptions): Promise<ExportOutcome> {
  const st = useExport.getState();
  if (st.running) return { status: "error", message: "Export lain sedang berjalan" };
  try {
    const plan = createExportPlan(show, options);
    const path = await pickPdfSavePath(defaultPdfName(show, options));
    if (!path) return { status: "cancelled" };
    useExport.getState().set({ running: "pdf", progress: 0, etaSeconds: null, error: null, cancelRequested: false });
    const started = performance.now();
    const bytes = await renderPdf(plan, {
      title: `${show.name} - ${options.kind}`,
      isCancelled: () => useExport.getState().cancelRequested,
      onProgress: (p) => {
        const elapsed = (performance.now() - started) / 1000;
        useExport.getState().set({ progress: p, etaSeconds: p > 0.02 ? (elapsed / p) * (1 - p) : null });
      },
    });
    await writeBinaryFile(path, bytes);
    return { status: "saved", path, pages: plan.pageCount };
  } catch (e) {
    if (e instanceof ExportCancelledError) return { status: "cancelled" };
    const message = e instanceof ExportOptionsError ? e.message : `Export PDF gagal: ${e instanceof Error ? e.message : String(e)}`;
    useExport.getState().set({ error: message });
    return { status: "error", message };
  } finally {
    useExport.getState().set({ running: null, cancelRequested: false, etaSeconds: null });
  }
}

export function requestCancelPdfExport(): void {
  useExport.getState().set({ cancelRequested: true });
}
