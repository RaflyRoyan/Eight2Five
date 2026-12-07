import { beforeEach, describe, expect, it } from "vitest";
import { alignOp, lineShape } from "../../../core/shapes";
import { selectCurrentSet, useEditor } from "../../../store/editor";
import { usePlayback } from "../../../store/slots/playback";
import { applyToSelection } from "../apply";
import { useToolStore } from "../toolStore";

function setup(n: number) {
  useEditor.getState().newShow();
  for (let i = 0; i < n; i++) useEditor.getState().addPerformerAt({ x: 20 + i * 3, y: 10 + (i % 3) });
  const ids = useEditor.getState().show.performers.map((p) => p.id);
  useEditor.getState().setSelection(ids);
  return ids;
}

beforeEach(() => {
  usePlayback.setState({ status: "stopped" });
  useToolStore.setState({ notice: null });
});

describe("applyToSelection", () => {
  it("satu entri undo, undo mengembalikan posisi", () => {
    const ids = setup(5);
    const ed = useEditor.getState();
    const before = selectCurrentSet(ed).positions;
    const pastLen = ed.past.length;
    expect(applyToSelection((p, i) => lineShape(p, { ids: i, from: { x: 0, y: 0 }, to: { x: 40, y: 0 } }))).toBe(true);
    const st = useEditor.getState();
    expect(st.past.length).toBe(pastLen + 1);
    const after = selectCurrentSet(st).positions;
    expect(after[ids[0]].x).toBeCloseTo(0, 9);
    expect(after[ids[4]].x).toBeCloseTo(40, 9);
    useEditor.getState().undo();
    expect(selectCurrentSet(useEditor.getState()).positions).toEqual(before);
  });
  it("seleksi kosong: tidak ada history, ada notice", () => {
    setup(3);
    useEditor.getState().setSelection([]);
    const len = useEditor.getState().past.length;
    expect(applyToSelection((p, i) => alignOp(p, { ids: i, mode: "left" }))).toBe(false);
    expect(useEditor.getState().past.length).toBe(len);
    expect(useToolStore.getState().notice).toBeTruthy();
  });
  it("tidak ada perubahan (sudah rata): tanpa entri history", () => {
    setup(3);
    applyToSelection((p, i) => alignOp(p, { ids: i, mode: "left" }));
    const len = useEditor.getState().past.length;
    expect(applyToSelection((p, i) => alignOp(p, { ids: i, mode: "left" }))).toBe(false);
    expect(useEditor.getState().past.length).toBe(len);
  });
  it("terkunci saat playback: posisi tidak berubah", () => {
    setup(3);
    usePlayback.setState({ status: "playing" });
    const before = selectCurrentSet(useEditor.getState()).positions;
    applyToSelection((p, i) => alignOp(p, { ids: i, mode: "left" }));
    expect(selectCurrentSet(useEditor.getState()).positions).toEqual(before);
  });
});
