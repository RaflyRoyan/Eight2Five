import { ValidationSession } from "../../core/validation";
import { useEditor } from "../../store/editor";
import { useValidation } from "../../store/slots/validation";

export const VALIDATION_DEBOUNCE_MS = 400;

export interface RunnerOptions {
  debounceMs?: number;
  session?: ValidationSession;
  /** Untuk test: yield pengganti setTimeout. */
  yieldFn?: () => Promise<void>;
  budgetMs?: number;
}

export interface ValidationRunner {
  /** Hitung segera (tombol manual / saat dibuka). */
  runNow(): Promise<void>;
  /** Berhenti mendengarkan dan batalkan jalan yang sedang berlangsung. */
  dispose(): void;
}

/**
 * Menjalankan validasi di luar komponen React (tab bawah hanya ter-mount saat aktif):
 * jalan pertama saat dipasang, lalu debounce setiap kali bagian relevan Show berubah.
 * Hitungan dipecah per transisi dengan yield (tidak membekukan UI). Jalan yang usang dibatalkan.
 */
export function createValidationRunner(opts: RunnerOptions = {}): ValidationRunner {
  const debounceMs = opts.debounceMs ?? VALIDATION_DEBOUNCE_MS;
  const session = opts.session ?? new ValidationSession();
  let token = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let disposed = false;

  const runNow = async () => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    if (disposed) return;
    const mine = ++token;
    const show = useEditor.getState().show;
    const store = useValidation.getState();
    store.set({ computing: true });
    const t0 = performance.now();
    const issues = await session.validateAsync(show, show.validation, {
      isCancelled: () => mine !== token || disposed,
      yieldFn: opts.yieldFn,
      budgetMs: opts.budgetMs,
    });
    if (issues === null || mine !== token) return;
    const cur = useValidation.getState();
    useValidation.setState({
      issues,
      computing: false,
      highlighted: cur.highlighted && issues.some((i) => i.id === cur.highlighted) ? cur.highlighted : null,
      lastRun: { ms: performance.now() - t0, computed: session.stats.computed, cached: session.stats.cached },
    });
  };

  const unsub = useEditor.subscribe((s, prev) => {
    const a = s.show;
    const b = prev.show;
    if (a === b) return;
    if (a.sets === b.sets && a.performers === b.performers && a.validation === b.validation && a.fieldType === b.fieldType) return;
    if (timer) clearTimeout(timer);
    useValidation.setState({ computing: true });
    timer = setTimeout(() => void runNow(), debounceMs);
  });

  void runNow();

  return {
    runNow,
    dispose() {
      disposed = true;
      token++;
      if (timer) clearTimeout(timer);
      unsub();
      useValidation.setState({ computing: false });
    },
  };
}

let current: ValidationRunner | null = null;
/** Runner singleton aplikasi (dipasang dari index.ts). */
export function installValidationRunner(): ValidationRunner {
  current?.dispose();
  current = createValidationRunner();
  return current;
}
export const runValidationNow = (): Promise<void> => current?.runNow() ?? Promise.resolve();
