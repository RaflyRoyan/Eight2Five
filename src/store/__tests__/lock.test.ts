import { beforeEach, describe, expect, it } from "vitest";
import { useEditor } from "../editor";
import { usePlayback } from "../slots/playback";

beforeEach(() => {
  usePlayback.setState({ status: "stopped" });
  useEditor.getState().newShow();
});

describe("editor read-only saat playback", () => {
  it("stopped: edit berjalan", () => {
    useEditor.getState().addPerformerAt({ x: 60, y: 20 });
    expect(useEditor.getState().show.performers).toHaveLength(1);
  });
  it.each(["playing", "paused"] as const)("%s: semua aksi mutasi diabaikan", (status) => {
    useEditor.getState().addPerformerAt({ x: 60, y: 20 });
    const before = useEditor.getState().show;
    usePlayback.setState({ status });
    const ed = useEditor.getState();
    ed.addPerformerAt({ x: 1, y: 1 });
    ed.moveSelected({ [before.performers[0].id]: { x: 5, y: 5 } });
    ed.deleteSelected();
    ed.addSet();
    ed.duplicateSet();
    ed.renameShow("X");
    ed.undo();
    expect(useEditor.getState().show).toBe(before);
  });
  it("seleksi dan pindah set tetap boleh saat playback", () => {
    usePlayback.setState({ status: "playing" });
    useEditor.getState().setSelection(["a"]);
    expect(useEditor.getState().selection).toEqual(["a"]);
  });
  it("edit kembali normal setelah stop", () => {
    usePlayback.setState({ status: "playing" });
    useEditor.getState().addPerformerAt({ x: 1, y: 1 });
    usePlayback.setState({ status: "stopped" });
    useEditor.getState().addPerformerAt({ x: 1, y: 1 });
    expect(useEditor.getState().show.performers).toHaveLength(1);
  });
});

describe("patchShow", () => {
  it("mengubah field show dengan satu entri undo dan bisa di-undo", () => {
    const ed = useEditor.getState();
    ed.patchShow({ hashStandard: "nfl" });
    expect(useEditor.getState().show.hashStandard).toBe("nfl");
    expect(useEditor.getState().past).toHaveLength(1);
    useEditor.getState().undo();
    expect(useEditor.getState().show.hashStandard).toBe("college");
  });
  it("diabaikan saat playback", () => {
    usePlayback.setState({ status: "playing" });
    useEditor.getState().patchShow({ hashStandard: "nfl" });
    expect(useEditor.getState().show.hashStandard).toBe("college");
  });
});
