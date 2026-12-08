import type { ExportOptions } from "../contracts";
import type { Show } from "../model";

export class ExportOptionsError extends Error {
  readonly errors: string[];
  constructor(errors: string[]) {
    super(`Opsi export tidak valid: ${errors.join("; ")}`);
    this.name = "ExportOptionsError";
    this.errors = errors;
  }
}

/** Daftar pesan error (Indonesia); kosong = valid. Murni, tidak melempar. */
export function validateExportOptions(show: Show, options: ExportOptions): string[] {
  const errors: string[] = [];
  if (!["drill-chart", "dot-book", "binder", "production-sheet"].includes(options.kind)) errors.push(`Jenis export tidak dikenal: ${String(options.kind)}`);
  if (!["A4", "Letter"].includes(options.paper)) errors.push(`Ukuran kertas tidak dikenal: ${String(options.paper)}`);
  if (options.stepPrecision !== 0.5 && options.stepPrecision !== 1) errors.push("Presisi step harus 0.5 atau 1");
  if (options.setRange) {
    const [from, to] = options.setRange;
    const n = show.sets.length;
    if (!Number.isInteger(from) || !Number.isInteger(to)) errors.push("Rentang set harus bilangan bulat");
    else if (n === 0) errors.push("Rentang set diberikan tetapi show tidak punya set");
    else if (from < 0 || to > n - 1 || from > to) errors.push(`Rentang set [${from}, ${to}] di luar batas (0..${n - 1}, dari <= sampai)`);
  }
  if (options.performerIds) {
    if (options.performerIds.length === 0) errors.push("Daftar performer kosong; pilih minimal satu atau biarkan undefined untuk semua");
    const known = new Set(show.performers.map((p) => p.id));
    const unknown = options.performerIds.filter((id) => !known.has(id));
    if (unknown.length) errors.push(`Performer tidak dikenal: ${unknown.join(", ")}`);
  }
  return errors;
}

export function assertValidExportOptions(show: Show, options: ExportOptions): void {
  const errors = validateExportOptions(show, options);
  if (errors.length) throw new ExportOptionsError(errors);
}

/** Indeks set terpilih (urut naik). */
export function selectedSetIndices(show: Show, options: ExportOptions): number[] {
  const [from, to] = options.setRange ?? [0, show.sets.length - 1];
  const out: number[] = [];
  for (let i = from; i <= to; i++) out.push(i);
  return out;
}
