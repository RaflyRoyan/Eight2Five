import { describe, expect, it } from "vitest";
import { findMarkByName, markAtCount, nextMark, previousMark, sortedMarks } from "../rehearsal";

const show = {
  rehearsalMarks: [
    { id: "c", name: "C", count: 32 },
    { id: "a", name: "A", count: 0 },
    { id: "b", name: "B", count: 16 },
  ],
};

describe("rehearsal marks", () => {
  it("urut tanpa memutasi", () => {
    expect(sortedMarks(show).map((m) => m.id)).toEqual(["a", "b", "c"]);
    expect(show.rehearsalMarks[0].id).toBe("c");
  });
  it("markAtCount", () => {
    expect(markAtCount(show, 0)?.id).toBe("a");
    expect(markAtCount(show, 15.9)?.id).toBe("a");
    expect(markAtCount(show, 16)?.id).toBe("b");
    expect(markAtCount(show, 999)?.id).toBe("c");
    expect(markAtCount({ rehearsalMarks: [{ id: "x", name: "X", count: 4 }] }, 2)).toBeNull();
  });
  it("next / previous", () => {
    expect(nextMark(show, 16)?.id).toBe("c");
    expect(nextMark(show, 32)).toBeNull();
    expect(previousMark(show, 16)?.id).toBe("a");
    expect(previousMark(show, 0)).toBeNull();
  });
  it("cari nama", () => {
    expect(findMarkByName(show, " b ")?.count).toBe(16);
    expect(findMarkByName(show, "zzz")).toBeNull();
  });
});
