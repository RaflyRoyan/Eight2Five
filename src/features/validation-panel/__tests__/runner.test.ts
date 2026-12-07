import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Show } from "../../../core/model";
import { ValidationSession } from "../../../core/validation";
import { useEditor } from "../../../store/editor";
import { usePlayback } from "../../../store/slots/playback";
import { useValidation } from "../../../store/slots/validation";
import { createValidationRunner, type ValidationRunner } from "../runner";

const withSets = (show: Show, sep: number): Show => ({
  ...show,
  performers: [
    { id: "p", label: "P", color: "#fff" },
    { id: "q", label: "Q", color: "#fff" },
  ],
  sets: [
    { id: "a", name: "A", startCount: 0, durationCounts: 4, positions: { p: { x: 10, y: 10 }, q: { x: 10 + sep, y: 10 } } },
    { id: "b", name: "B", startCount: 4, durationCounts: 4, positions: { p: { x: 10, y: 10 }, q: { x: 10 + sep, y: 10 } } },
  ],
});

let runner: ValidationRunner | null = null;
beforeEach(() => {
  vi.useFakeTimers();
  usePlayback.setState({ status: "stopped" });
  useEditor.getState().newShow();
  useValidation.setState({ issues: [], computing: false, highlighted: null, lastRun: null });
});
afterEach(() => {
  runner?.dispose();
  runner = null;
  vi.useRealTimers();
});

const mk = (session = new ValidationSession()) =>
  (runner = createValidationRunner({ debounceMs: 100, session, budgetMs: 1e9 }));

describe("validation runner", () => {
  it("jalan pertama saat dipasang", async () => {
    useEditor.setState({ show: withSets(useEditor.getState().show, 0.2) });
    mk();
    await vi.advanceTimersByTimeAsync(0);
    expect(useValidation.getState().issues.map((i) => i.kind)).toEqual(["collision"]);
    expect(useValidation.getState().computing).toBe(false);
    expect(useValidation.getState().lastRun).not.toBeNull();
  });

  it("perubahan show: debounce, satu jalan untuk beberapa perubahan cepat", async () => {
    const session = new ValidationSession();
    const spy = vi.spyOn(session, "validateAsync");
    mk(session);
    await vi.advanceTimersByTimeAsync(0);
    expect(spy).toHaveBeenCalledTimes(1);
    useEditor.setState({ show: withSets(useEditor.getState().show, 0.2) });
    await vi.advanceTimersByTimeAsync(50);
    useEditor.setState({ show: withSets(useEditor.getState().show, 0.3) });
    expect(useValidation.getState().computing).toBe(true);
    await vi.advanceTimersByTimeAsync(99);
    expect(spy).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(10);
    expect(spy).toHaveBeenCalledTimes(2);
    expect(useValidation.getState().issues).toHaveLength(1);
    expect(useValidation.getState().computing).toBe(false);
  });

  it("ubah nama show (tak relevan) tidak memicu validasi", async () => {
    const session = new ValidationSession();
    const spy = vi.spyOn(session, "validateAsync");
    mk(session);
    await vi.advanceTimersByTimeAsync(0);
    useEditor.getState().renameShow("Baru");
    await vi.advanceTimersByTimeAsync(500);
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("ubah pengaturan batas via patchShow memicu validasi dan hasil mengikuti", async () => {
    useEditor.setState({ show: withSets(useEditor.getState().show, 1.5) });
    mk();
    await vi.advanceTimersByTimeAsync(0);
    expect(useValidation.getState().issues).toHaveLength(0);
    useEditor.getState().patchShow({ validation: { minDistanceYards: 2, minStepsToFive: 6, checkBounds: true } });
    await vi.advanceTimersByTimeAsync(150);
    expect(useValidation.getState().issues.map((i) => i.kind)).toEqual(["collision"]);
  });

  it("highlighted dibersihkan bila isunya hilang, dipertahankan bila masih ada", async () => {
    useEditor.setState({ show: withSets(useEditor.getState().show, 0.2) });
    mk();
    await vi.advanceTimersByTimeAsync(0);
    const id = useValidation.getState().issues[0].id;
    useValidation.setState({ highlighted: id });
    await runner!.runNow();
    expect(useValidation.getState().highlighted).toBe(id);
    useEditor.setState({ show: withSets(useEditor.getState().show, 5) });
    await vi.advanceTimersByTimeAsync(150);
    expect(useValidation.getState().highlighted).toBeNull();
  });

  it("jalan usang dibatalkan dan tidak menimpa hasil jalan baru", async () => {
    const rel: { fn: (() => void) | null } = { fn: null };
    const gate = () => new Promise<void>((res) => (rel.fn = res));
    useEditor.setState({ show: withSets(useEditor.getState().show, 0.2) }); // ada isu
    runner = createValidationRunner({ debounceMs: 100, budgetMs: 0, yieldFn: gate });
    await vi.advanceTimersByTimeAsync(0); // jalan 1 tertahan di yield
    expect(useValidation.getState().computing).toBe(true);
    useEditor.setState({ show: withSets(useEditor.getState().show, 5) }); // tak ada isu
    const second = runner.runNow();
    rel.fn!();
    await vi.advanceTimersByTimeAsync(0);
    while (useValidation.getState().computing) {
      rel.fn?.();
      await vi.advanceTimersByTimeAsync(0);
    }
    await second;
    expect(useValidation.getState().issues).toEqual([]);
  });

  it("dispose: tidak ada jalan lagi", async () => {
    const session = new ValidationSession();
    const spy = vi.spyOn(session, "validateAsync");
    mk(session);
    await vi.advanceTimersByTimeAsync(0);
    runner!.dispose();
    useEditor.setState({ show: withSets(useEditor.getState().show, 0.2) });
    await vi.advanceTimersByTimeAsync(500);
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
