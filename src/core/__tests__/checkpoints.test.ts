import { describe, expect, it } from "vitest";
import { cleanCheckpoints, fitCheckpoints, insertCheckpoint, legsOf, pointAtWaypoints, waypointsOf } from "../checkpoints";
import { copySets, pasteSets } from "../clipboard";
import { buildDotBook } from "../export-data/dotbook";
import { buildDrillChartPage } from "../export-data/chart";
import type { Checkpoint, Show } from "../model";
import { addPerformer, addSet, deletePerformers, deleteSet, duplicateSet, setCheckpoints, updateSet } from "../ops";
import { positionAt } from "../playback";
import { createEmptyShow, parseShow, serializeShow } from "../project";
import { strideSegments } from "../stride";
import { validateShow } from "../validation";
import { buildViewerData } from "../viewer/html";
import { VIEWER_PURE_JS } from "../viewer/runtimePure";
import { DEFAULT_VALIDATION } from "../model";

const cp = (id: string, x: number, y: number, count: number): Checkpoint => ({ id, x, y, count });

/** Dua set, performer a bergerak (0,10) -> (20,10) dalam 8 count. */
function twoSets(): Show {
  let s = createEmptyShow("t");
  s = addPerformer(s, "set-1", { x: 0, y: 10 }, "a");
  s = addSet(s, "set-1", "set-2");
  s = { ...s, sets: s.sets.map((x, i) => (i === 1 ? { ...x, positions: { a: { x: 20, y: 10 } } } : { ...x, durationCounts: 8 })) };
  return s;
}

describe("cleanCheckpoints", () => {
  it("buang yang di luar rentang, tidak bulat, kembar; urutkan", () => {
    const out = cleanCheckpoints([cp("a", 0, 0, 5), cp("b", 0, 0, 0), cp("c", 0, 0, 8), cp("d", 0, 0, 2.5), cp("e", 0, 0, 3), cp("f", 0, 0, 3), cp("g", NaN, 0, 4)], 8);
    expect(out.map((c) => c.id)).toEqual(["e", "a"]);
  });
  it("durasi terlalu pendek tidak punya checkpoint", () => {
    expect(cleanCheckpoints([cp("a", 0, 0, 1)], 1)).toEqual([]);
  });
});

describe("jalur", () => {
  const w = waypointsOf({ x: 0, y: 0 }, { x: 10, y: 10 }, 8, [cp("c", 10, 0, 4)]);
  it("titik pada count: segmen lurus, kecepatan tetap per segmen", () => {
    expect(pointAtWaypoints(w, 0)).toEqual({ x: 0, y: 0 });
    expect(pointAtWaypoints(w, 2)).toEqual({ x: 5, y: 0 });
    expect(pointAtWaypoints(w, 4)).toEqual({ x: 10, y: 0 });
    expect(pointAtWaypoints(w, 6)).toEqual({ x: 10, y: 5 });
    expect(pointAtWaypoints(w, 8)).toEqual({ x: 10, y: 10 });
    expect(pointAtWaypoints(w, 99)).toEqual({ x: 10, y: 10 });
  });
  it("legsOf", () => {
    const legs = legsOf(w);
    expect(legs.map((l) => [l.startOffset, l.counts, l.last])).toEqual([[0, 4, false], [4, 4, true]]);
  });
});

describe("insertCheckpoint", () => {
  it("count sebanding jarak dan urut", () => {
    const r = insertCheckpoint({ x: 0, y: 0 }, { x: 10, y: 0 }, 8, undefined, { x: 5, y: 0 }, "n")!;
    expect(r).toHaveLength(1);
    expect(r[0].count).toBe(4);
  });
  it("memilih segmen yang paling sedikit menambah jalur", () => {
    const first = insertCheckpoint({ x: 0, y: 0 }, { x: 20, y: 0 }, 12, undefined, { x: 10, y: 5 }, "a")!;
    const second = insertCheckpoint({ x: 0, y: 0 }, { x: 20, y: 0 }, 12, first, { x: 15, y: 5 }, "b")!;
    expect(second.map((c) => c.id)).toEqual(["a", "b"]);
    expect(second[0].count).toBeLessThan(second[1].count);
  });
  it("tanpa ruang: null", () => {
    expect(insertCheckpoint({ x: 0, y: 0 }, { x: 10, y: 0 }, 1, undefined, { x: 5, y: 0 }, "n")).toBeNull();
    expect(insertCheckpoint({ x: 0, y: 0 }, { x: 10, y: 0 }, 2, [cp("a", 5, 0, 1)], { x: 5, y: 1 }, "n")).toBeNull();
  });
});

describe("fitCheckpoints", () => {
  it("skala saat durasi berubah dan buang yang tidak muat", () => {
    const out = fitCheckpoints([cp("a", 0, 0, 2), cp("b", 0, 0, 6)], 8, 16);
    expect(out.map((c) => c.count)).toEqual([4, 12]);
    expect(fitCheckpoints([cp("a", 0, 0, 2), cp("b", 0, 0, 3)], 8, 1)).toEqual([]);
  });
});

describe("positionAt dengan checkpoint", () => {
  it("lewat checkpoint, tanpa checkpoint tetap lurus", () => {
    const base = twoSets();
    expect(positionAt(base, 4).a).toEqual({ x: 10, y: 10 });
    const withCp = setCheckpoints(base, "set-1", "a", [cp("c", 10, 20, 4)]);
    expect(positionAt(withCp, 4).a).toEqual({ x: 10, y: 20 });
    expect(positionAt(withCp, 0).a).toEqual({ x: 0, y: 10 });
    expect(positionAt(withCp, 8).a).toEqual({ x: 20, y: 10 });
    expect(positionAt(withCp, 6).a).toEqual({ x: 15, y: 15 });
  });
});

describe("validasi", () => {
  /** a: kiri ke kanan, b: kanan ke kiri di y yang sama => tabrakan di tengah. */
  function headOn(): Show {
    let s = createEmptyShow("t");
    s = addPerformer(s, "set-1", { x: 0, y: 10 }, "a");
    s = addPerformer(s, "set-1", { x: 20, y: 10 }, "b");
    s = addSet(s, "set-1", "set-2");
    s = {
      ...s,
      sets: s.sets.map((x, i) => (i === 1 ? { ...x, positions: { a: { x: 20, y: 10 }, b: { x: 0, y: 10 } } } : { ...x, durationCounts: 16 })),
    };
    return s;
  }
  it("tabrakan hilang bila satu performer lewat checkpoint", () => {
    const s = headOn();
    const kinds = (sh: Show) => validateShow(sh, { ...DEFAULT_VALIDATION }).map((i) => i.kind);
    expect(kinds(s)).toContain("collision");
    const fixed = setCheckpoints(s, "set-1", "a", [cp("c", 10, 14, 8)]);
    expect(kinds(fixed)).not.toContain("collision");
  });
  it("langkah terlalu besar dinilai per segmen", () => {
    const s = setCheckpoints(twoSets(), "set-1", "a", [cp("c", 0.5, 10, 1)]); // 0.5 yd dalam 1 count, lalu 19.5 yd dalam 7 count
    const issues = validateShow(s, { ...DEFAULT_VALIDATION, minStepsToFive: 6, minDistanceYards: 0 });
    const big = issues.find((i) => i.kind === "step-too-large");
    expect(big).toBeDefined();
  });
  it("cache memakai checkpoint sebagai kunci", () => {
    const s = headOn();
    const a = validateShow(s, { ...DEFAULT_VALIDATION });
    const b = validateShow(setCheckpoints(s, "set-1", "a", [cp("c", 10, 14, 8)]), { ...DEFAULT_VALIDATION });
    expect(a.length).not.toBe(b.length);
  });
});

describe("operasi set", () => {
  it("hapus performer menghapus checkpoint-nya", () => {
    const s = setCheckpoints(twoSets(), "set-1", "a", [cp("c", 5, 5, 4)]);
    const after = deletePerformers(s, ["a"]);
    expect(after.sets[0].checkpoints).toBeUndefined();
  });
  it("set baru mengambil alih jalur menuju set berikutnya", () => {
    const s = setCheckpoints(twoSets(), "set-1", "a", [cp("c", 5, 5, 4)]);
    const inserted = duplicateSet(s, "set-1", "dup");
    expect(inserted.sets[0].checkpoints).toBeUndefined();
    expect(inserted.sets[1].id).toBe("dup");
    expect(inserted.sets[1].checkpoints?.a).toHaveLength(1);
    expect(inserted.sets[1].checkpoints?.a[0]).toMatchObject({ x: 5, y: 5, count: 4 });
  });
  it("hapus set: set sebelumnya kehilangan checkpoint yang tujuannya hilang", () => {
    let s = twoSets();
    s = addSet(s, "set-2", "set-3");
    s = setCheckpoints(s, "set-1", "a", [cp("c", 5, 5, 4)]);
    const after = deleteSet(s, "set-2");
    expect(after.sets[0].checkpoints).toBeUndefined();
  });
  it("ubah durasi menyesuaikan count", () => {
    const s = setCheckpoints(twoSets(), "set-1", "a", [cp("c", 5, 5, 4)]);
    const after = updateSet(s, "set-1", { durationCounts: 16 });
    expect(after.sets[0].checkpoints?.a[0].count).toBe(8);
    const tiny = updateSet(s, "set-1", { durationCounts: 1 });
    expect(tiny.sets[0].checkpoints).toBeUndefined();
  });
});

describe("format", () => {
  it("round-trip dan validasi", () => {
    const s = setCheckpoints(twoSets(), "set-1", "a", [cp("c", 5, 5, 4)]);
    expect(parseShow(serializeShow(s)).sets[0].checkpoints?.a[0].count).toBe(4);
    const bad = { ...s, sets: [{ ...s.sets[0], checkpoints: { a: [{ id: "x", x: 1, y: 1, count: 2.5 }] } }, s.sets[1]] };
    expect(() => parseShow(JSON.stringify({ version: 6, show: bad }))).toThrow(/checkpoint/);
  });
});

describe("ekspor", () => {
  const s = setCheckpoints(twoSets(), "set-1", "a", [cp("c", 10, 20, 4)]);
  it("dot book: baris checkpoint lalu baris set memakai segmen terakhir", () => {
    const rows = buildDotBook(s, { kind: "dot-book", paper: "A4", showGhost: false, stepPrecision: 0.5 });
    const mine = rows.filter((r) => r.setIndex === 1);
    expect(mine.map((r) => r.checkpoint)).toEqual([1, undefined]);
    expect(mine[0].coordinates).toEqual({ x: 10, y: 20 });
    expect(mine[0].startCount).toBe(5); // count 4 dari awal set 1 => tampil 5
    expect(mine[0].durationCounts).toBe(4);
    expect(mine[1].durationCounts).toBe(8);
    expect(mine[1].stepsToFive).not.toBeNull();
  });
  it("stride: satu segmen per leg", () => {
    expect(strideSegments(s, 1)).toHaveLength(2);
  });
  it("PDF: ghost-path per segmen dan penanda checkpoint", () => {
    const page = buildDrillChartPage({ show: s, paper: "A4", showGhost: true, performers: s.performers }, 1);
    expect(page.items.filter((i) => i.tag === "ghost-path")).toHaveLength(2);
    expect(page.items.filter((i) => i.tag === "checkpoint")).toHaveLength(1);
  });
  it("viewer: posisi sama dengan inti", () => {
    const D = buildViewerData(s) as { sets: unknown[] };
    const pure = new Function(VIEWER_PURE_JS + "; return { ddSorted: ddSorted, ddPositionsAt: ddPositionsAt };")() as {
      ddSorted: (d: unknown) => unknown[];
      ddPositionsAt: (s: unknown[], c: number) => Record<string, number[]>;
    };
    const S = pure.ddSorted(D);
    for (const c of [0, 1, 3.5, 4, 5, 6.5, 8, 9]) {
      const core = positionAt(s, c).a;
      const js = pure.ddPositionsAt(S, c).a;
      expect(js[0]).toBeCloseTo(core.x, 3);
      expect(js[1]).toBeCloseTo(core.y, 3);
    }
  });
});

describe("salin/tempel set", () => {
  it("checkpoint ikut untuk transisi di dalam tempelan, bukan set terakhir", () => {
    const s = setCheckpoints(twoSets(), "set-1", "a", [cp("c", 5, 5, 4)]);
    const clip = copySets(s, ["set-1", "set-2"])!;
    const r = pasteSets(s, "set-2", clip);
    const inserted = r.show.sets.filter((x) => r.insertedSetIds.includes(x.id));
    expect(inserted[0].checkpoints?.a).toHaveLength(1);
    expect(inserted[1].checkpoints).toBeUndefined();
    expect(r.show.sets[1].checkpoints).toBeUndefined();
  });
});

import { addCheckpointAt, clearCheckpointsOf, removeCheckpointOf, transitionOf, updateCheckpointOf } from "../checkpointOps";

describe("operasi checkpoint atas show", () => {
  let n = 0;
  const mk = () => `cp${++n}`;
  function row(): Show {
    let s = createEmptyShow("t");
    s = addPerformer(s, "set-1", { x: 0, y: 10 }, "a");
    s = addPerformer(s, "set-1", { x: 0, y: 12 }, "b");
    s = addSet(s, "set-1", "set-2");
    return {
      ...s,
      sets: s.sets.map((x, i) => (i === 1 ? { ...x, positions: { a: { x: 20, y: 10 }, b: { x: 20, y: 12 } } } : { ...x, durationCounts: 8 })),
    };
  }
  it("set terakhir tidak punya transisi", () => {
    expect(transitionOf(row(), "set-2")).toBeNull();
    expect(addCheckpointAt(row(), "set-2", ["a"], { x: 5, y: 5 }, mk).added).toBe(0);
  });
  it("beberapa performer berbelok bersama dengan offset tujuan dipertahankan", () => {
    const r = addCheckpointAt(row(), "set-1", ["a", "b"], { x: 10, y: 20 }, mk);
    expect(r.added).toBe(2);
    expect(r.show.sets[0].checkpoints?.a[0]).toMatchObject({ x: 10, y: 20 });
    expect(r.show.sets[0].checkpoints?.b[0]).toMatchObject({ x: 10, y: 22 });
  });
  it("performer yang tidak ada di kedua set dilewati", () => {
    const r = addCheckpointAt(row(), "set-1", ["a", "zzz"], { x: 10, y: 20 }, mk);
    expect(r.added).toBe(1);
    expect(r.skipped).toBe(1);
  });
  it("update: count harus sah dan unik; daftar diurut ulang", () => {
    let s = addCheckpointAt(row(), "set-1", ["a"], { x: 5, y: 15 }, mk).show;
    s = addCheckpointAt(s, "set-1", ["a"], { x: 15, y: 15 }, mk).show;
    const [c1, c2] = s.sets[0].checkpoints!.a;
    expect(updateCheckpointOf(s, "set-1", "a", c2.id, { count: c1.count })).toBe(s); // bentrok
    expect(updateCheckpointOf(s, "set-1", "a", c2.id, { count: 8 })).toBe(s); // di luar rentang
    expect(updateCheckpointOf(s, "set-1", "a", c2.id, { count: 2.5 })).toBe(s);
    const swapped = updateCheckpointOf(s, "set-1", "a", c2.id, { count: 1 });
    expect(swapped.sets[0].checkpoints!.a.map((c) => c.id)).toEqual([c2.id, c1.id]);
    const moved = updateCheckpointOf(s, "set-1", "a", c1.id, { x: 1, y: 2 });
    expect(moved.sets[0].checkpoints!.a[0]).toMatchObject({ x: 1, y: 2 });
  });
  it("hapus satu dan hapus semua", () => {
    let s = addCheckpointAt(row(), "set-1", ["a", "b"], { x: 5, y: 15 }, mk).show;
    const id = s.sets[0].checkpoints!.a[0].id;
    s = removeCheckpointOf(s, "set-1", "a", id);
    expect(s.sets[0].checkpoints!.a).toBeUndefined();
    expect(s.sets[0].checkpoints!.b).toHaveLength(1);
    s = clearCheckpointsOf(s, "set-1", ["b"]);
    expect(s.sets[0].checkpoints).toBeUndefined();
  });
});

import { setMoveWindow, staggerMoves } from "../checkpointOps";
import { windowOf, withWindow } from "../checkpoints";

describe("waktu gerak (tahan)", () => {
  let n = 0;
  const mk = () => `w${++n}`;
  function three(): Show {
    let s = createEmptyShow("t");
    for (const id of ["a", "b", "c"]) s = addPerformer(s, "set-1", { x: 0, y: 10 + (id.charCodeAt(0) - 97) }, id);
    s = addSet(s, "set-1", "set-2");
    return {
      ...s,
      sets: s.sets.map((x, i) =>
        i === 1 ? { ...x, positions: { a: { x: 20, y: 10 }, b: { x: 20, y: 11 }, c: { x: 20, y: 12 } } } : { ...x, durationCounts: 8 },
      ),
    };
  }
  it("diam sampai count 4, lalu jalan sampai tiba di 8", () => {
    const s = setMoveWindow(three(), "set-1", ["a"], 4, 8, mk).show;
    expect(positionAt(s, 2).a).toEqual({ x: 0, y: 10 });
    expect(positionAt(s, 4).a).toEqual({ x: 0, y: 10 });
    expect(positionAt(s, 6).a).toEqual({ x: 10, y: 10 });
    expect(positionAt(s, 8).a).toEqual({ x: 20, y: 10 });
  });
  it("tiba lebih awal lalu diam", () => {
    const s = setMoveWindow(three(), "set-1", ["a"], 0, 4, mk).show;
    expect(positionAt(s, 2).a).toEqual({ x: 10, y: 10 });
    expect(positionAt(s, 6).a).toEqual({ x: 20, y: 10 });
  });
  it("titik tahan ikut posisi set bila posisi diedit", () => {
    let s = setMoveWindow(three(), "set-1", ["a"], 4, 8, mk).show;
    s = { ...s, sets: s.sets.map((x, i) => (i === 0 ? { ...x, positions: { ...x.positions, a: { x: 2, y: 10 } } } : x)) };
    expect(positionAt(s, 1).a).toEqual({ x: 2, y: 10 });
  });
  it("checkpoint biasa dipetakan ke jendela baru; tidak muat = null", () => {
    const base = [cp("m", 5, 5, 4)];
    const out = withWindow(base, 8, 2, 8, mk)!;
    const mid = out.find((c) => !c.hold)!;
    expect(mid.count).toBeGreaterThan(2);
    expect(mid.count).toBeLessThan(8);
    expect(windowOf(out, 8)).toEqual({ start: 2, end: 8 });
    expect(withWindow(base, 8, 3, 4, mk)).toBeNull();
    expect(withWindow(undefined, 8, 4, 4, mk)).toBeNull();
    expect(withWindow(undefined, 8, 0, 9, mk)).toBeNull();
  });
  it("kembali ke jendela penuh menghapus titik tahan", () => {
    const a = withWindow(undefined, 8, 3, 6, mk)!;
    expect(withWindow(a, 8, 0, 8, mk)).toEqual([]);
  });
  it("berangkat berurutan: selang 2, durasi gerak sama", () => {
    const r = staggerMoves(three(), "set-1", ["c", "a", "b"], 2, mk)!;
    expect(windowOf(r.show.sets[0].checkpoints!.b, 8)).toEqual({ start: 2, end: 6 });
    expect(windowOf(r.show.sets[0].checkpoints!.c, 8)).toEqual({ start: 4, end: 8 });
    expect(r.show.sets[0].checkpoints!.a.find((c) => c.hold === "to")?.count).toBe(4);
    expect(staggerMoves(three(), "set-1", ["a", "b", "c"], 4, mk)).toBeNull();
  });
  it("viewer cocok dengan inti untuk titik tahan", () => {
    const s = setMoveWindow(three(), "set-1", ["a"], 4, 8, mk).show;
    const D = buildViewerData(s);
    const pure = new Function(VIEWER_PURE_JS + "; return { ddSorted: ddSorted, ddPositionsAt: ddPositionsAt };")() as {
      ddSorted: (d: unknown) => unknown[];
      ddPositionsAt: (s: unknown[], c: number) => Record<string, number[]>;
    };
    const S = pure.ddSorted(D);
    for (const c of [0, 2, 4, 6, 8]) {
      expect(pure.ddPositionsAt(S, c).a[0]).toBeCloseTo(positionAt(s, c).a.x, 3);
    }
  });
});

import { applyDrawnPath } from "../checkpointOps";
import { checkpointsFromPath } from "../checkpoints";

describe("jalur gambar tangan", () => {
  let n = 0;
  const mk = () => `d${++n}`;
  const A = { x: 0, y: 0 };
  const B = { x: 20, y: 0 };
  it("jalur siku: satu checkpoint di sudut, count sebanding panjang", () => {
    const drawn = [{ x: 0, y: 5 }, { x: 0, y: 10 }, { x: 10, y: 10 }, { x: 20, y: 10 }, { x: 20, y: 5 }];
    const r = checkpointsFromPath(A, B, 12, drawn, undefined, mk)!;
    expect(r.length).toBe(2);
    expect(r[0]).toMatchObject({ x: 0, y: 10 });
    expect(r[1]).toMatchObject({ x: 20, y: 10 });
    expect(r[0].count).toBeLessThan(r[1].count);
    expect(r[1].count).toBeLessThan(12);
  });
  it("jalur lurus: tanpa checkpoint", () => {
    expect(checkpointsFromPath(A, B, 8, [{ x: 5, y: 0.1 }, { x: 10, y: -0.1 }, { x: 15, y: 0 }], undefined, mk)).toEqual([]);
  });
  it("terlalu banyak belokan untuk count: disederhanakan", () => {
    const zig = Array.from({ length: 40 }, (_, i) => ({ x: i * 0.5, y: i % 2 ? 4 : -4 }));
    const r = checkpointsFromPath(A, B, 5, zig, undefined, mk)!;
    expect(r.length).toBeLessThanOrEqual(4);
  });
  it("hormati jendela gerak (titik tahan tetap, checkpoint di dalamnya)", () => {
    const hold = withWindow(undefined, 12, 4, 12, mk)!;
    const r = checkpointsFromPath(A, B, 12, [{ x: 10, y: 8 }], hold, mk)!;
    expect(r[0].hold).toBe("from");
    const mid = r.find((c) => !c.hold)!;
    expect(mid.count).toBeGreaterThan(4);
    expect(mid.count).toBeLessThan(12);
  });
  it("banyak performer: bentuk sama digeser sesuai tujuan; menimpa checkpoint lama", () => {
    let s = createEmptyShow("t");
    s = addPerformer(s, "set-1", { x: 0, y: 0 }, "a");
    s = addPerformer(s, "set-1", { x: 0, y: 2 }, "b");
    s = addSet(s, "set-1", "set-2");
    s = { ...s, sets: s.sets.map((x, i) => (i === 1 ? { ...x, positions: { a: { x: 20, y: 0 }, b: { x: 20, y: 2 } } } : { ...x, durationCounts: 12 })) };
    s = setCheckpoints(s, "set-1", "a", [cp("old", 3, 3, 3)]);
    const r = applyDrawnPath(s, "set-1", ["a", "b"], [{ x: 0, y: 10 }, { x: 20, y: 10 }], mk);
    expect(r.changed).toBe(2);
    const a = r.show.sets[0].checkpoints!.a;
    const b = r.show.sets[0].checkpoints!.b;
    expect(a.some((c) => c.id === "old")).toBe(false);
    expect(a[0]).toMatchObject({ x: 0, y: 10 });
    expect(b[0]).toMatchObject({ x: 0, y: 12 });
  });
  it("tidak ada transisi: tidak berubah", () => {
    const s = twoSets();
    expect(applyDrawnPath(s, "set-2", ["a"], [{ x: 1, y: 1 }], mk).changed).toBe(0);
  });
});
