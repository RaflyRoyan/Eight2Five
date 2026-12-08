import { describe, expect, it } from "vitest";
import { addGroup, addPerformer, assignGroup, copySets, createEmptyShow, duplicateSet, makeSketch, pasteSets, strideSegments, strideZone, updatePerformer, addSketchTo } from "../index";

function source() {
  let s = createEmptyShow("A");
  s = addPerformer(s, "set-1", { x: 10, y: 10 }, "a");
  s = addPerformer(s, "set-1", { x: 12, y: 10 }, "b");
  s = addGroup(s, "Brass", "g1");
  s = assignGroup(updatePerformer(s, "a", { name: "Budi" }), ["a"], "g1");
  s = duplicateSet(s, "set-1", "set-2");
  s = {
    ...s,
    sets: s.sets.map((x) =>
      x.id === "set-2"
        ? { ...addSketchTo(x, makeSketch("line", [{ x: 0, y: 0 }, { x: 4, y: 0 }], "k")!), notes: "catatan", durationCounts: 16, positions: { a: { x: 30, y: 20 }, b: { x: 32, y: 20 } } }
        : x,
    ),
  };
  return s;
}

describe("copySets / pasteSets", () => {
  it("copySets: urutan menurut show, hanya performer yang dipakai, deep copy", () => {
    const s = source();
    const clip = copySets(s, ["set-2", "set-1"])!;
    expect(clip.sets.map((x) => x.name)).toEqual(["Set 1", "Set 1 copy"]);
    expect(clip.performers.map((p) => p.id)).toEqual(["a", "b"]);
    expect(clip.groups.map((g) => g.name)).toEqual(["Brass"]);
    clip.sets[0].positions.a.x = 999;
    expect(s.sets[0].positions.a.x).toBe(10);
    expect(copySets(s, ["nope"])).toBeNull();
  });

  it("tempel ke show kosong: performer dan grup dibuat, set disisipkan setelah set aktif", () => {
    const clip = copySets(source(), ["set-2"])!;
    const target = createEmptyShow("B");
    const r = pasteSets(target, "set-1", clip);
    expect(r.added).toBe(2);
    expect(r.matched).toBe(0);
    expect(r.show.sets).toHaveLength(2);
    expect(r.show.sets[1].startCount).toBe(8);
    expect(r.show.sets[1].durationCounts).toBe(16);
    expect(r.show.sets[1].notes).toBe("catatan");
    expect(r.show.sets[1].sketches).toHaveLength(1);
    expect(r.show.groups.map((g) => g.name)).toEqual(["Brass"]);
    const a = r.show.performers.find((p) => p.label === "1")!;
    expect(a.name).toBe("Budi");
    expect(a.groupId).toBe(r.show.groups[0].id);
    expect(r.show.sets[1].positions[a.id]).toEqual({ x: 30, y: 20 });
    expect(r.show.sets[0].positions[a.id]).toBeUndefined();
  });

  it("tempel mencocokkan performer lewat kode dan grup lewat nama", () => {
    const clip = copySets(source(), ["set-2"])!;
    let target = createEmptyShow("B");
    target = addPerformer(target, "set-1", { x: 50, y: 5 }, "x1"); // label "1"
    target = addGroup(target, "brass", "tg");
    const r = pasteSets(target, "set-1", clip);
    expect(r.matched).toBe(1);
    expect(r.added).toBe(1);
    expect(r.show.groups).toHaveLength(1);
    expect(r.show.sets[1].positions.x1).toEqual({ x: 30, y: 20 });
    expect(r.show.performers).toHaveLength(2);
  });

  it("set aktif tidak dikenal atau clip kosong tidak mengubah show", () => {
    const clip = copySets(source(), ["set-1"])!;
    const target = createEmptyShow();
    expect(pasteSets(target, "ghost", clip).show).toBe(target);
    expect(pasteSets(target, "set-1", { ...clip, sets: [] }).show).toBe(target);
  });

  it("tempel dua kali menghasilkan id unik", () => {
    const clip = copySets(source(), ["set-1"])!;
    let t = createEmptyShow();
    t = pasteSets(t, "set-1", clip).show;
    t = pasteSets(t, t.sets[0].id, clip).show;
    expect(new Set(t.sets.map((s) => s.id)).size).toBe(t.sets.length);
    expect(t.performers).toHaveLength(2);
  });

  it("duplicateSet ikut menyalin catatan dan sketsa dengan id baru", () => {
    const s = source();
    const d = duplicateSet(s, "set-2", "set-3");
    const copy = d.sets.find((x) => x.id === "set-3")!;
    expect(copy.notes).toBe("catatan");
    expect(copy.sketches).toHaveLength(1);
    expect(copy.sketches![0].id).not.toBe("k");
  });
});

describe("zona langkah", () => {
  it("strideZone: merah < min, kuning < 8, hijau", () => {
    expect(strideZone(5, 6)).toBe("bad");
    expect(strideZone(6, 6)).toBe("warn");
    expect(strideZone(7.9, 6)).toBe("warn");
    expect(strideZone(8, 6)).toBe("ok");
  });

  it("segmen memakai durasi set asal; yang diam dan set pertama dilewati", () => {
    let s = createEmptyShow();
    s = addPerformer(s, "set-1", { x: 10, y: 10 }, "a");
    s = addPerformer(s, "set-1", { x: 20, y: 10 }, "b");
    s = duplicateSet(s, "set-1", "set-2");
    // set-1 durasi 8; a bergerak 5 yd => 8*5/5 = 8 to 5; b tidak bergerak
    s = { ...s, sets: s.sets.map((x) => (x.id === "set-2" ? { ...x, positions: { a: { x: 15, y: 10 }, b: { x: 20, y: 10 } } } : x)) };
    expect(strideSegments(s, 0)).toEqual([]);
    const seg = strideSegments(s, 1);
    expect(seg).toHaveLength(1);
    expect(seg[0]).toMatchObject({ performerId: "a", stepsToFive: 8, zone: "ok" });
    // jarak 10 yd => 4 to 5 => merah (min 6)
    s = { ...s, sets: s.sets.map((x) => (x.id === "set-2" ? { ...x, positions: { a: { x: 20, y: 10 }, b: { x: 20, y: 10 } } } : x)) };
    expect(strideSegments(s, 1)[0]).toMatchObject({ stepsToFive: 4, zone: "bad" });
    expect(strideSegments(s, 99)).toEqual([]);
  });
});
