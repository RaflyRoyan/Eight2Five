import { describe, expect, it } from "vitest";
import { validateShow } from "../validator";
import { mkShow, set, settings } from "./helpers";

const kinds = (issues: { kind: string }[]) => issues.map((i) => i.kind);

describe("tabrakan", () => {
  it("dua performer saling mendekat: satu isu dengan rentang count", () => {
    // jarak(k) = 20 - 1.25k (D=16); < 1 hanya di k=16
    const show = mkShow([
      set("s1", 4, 16, { p: { x: 0, y: 10 }, q: { x: 20, y: 10 } }),
      set("s2", 20, 8, { p: { x: 10, y: 10 }, q: { x: 10, y: 10 } }),
    ]);
    const issues = validateShow(show, settings());
    const col = issues.filter((i) => i.kind === "collision");
    expect(col).toHaveLength(1);
    expect(col[0]).toMatchObject({ setId: "s1", setIndex: 0, count: 20, performerIds: ["p", "q"] });
    expect(col[0].at).toHaveLength(2);
  });

  it("melintas persis di titik yang sama: SATU isu untuk rentang count berurutan", () => {
    // D=64, jarak(k)=|20-0.625k| < 1 untuk k=31..33
    const show = mkShow([
      set("s1", 0, 64, { p: { x: 0, y: 10 }, q: { x: 20, y: 10 } }),
      set("s2", 64, 8, { p: { x: 20, y: 10 }, q: { x: 0, y: 10 } }),
    ]);
    const issues = validateShow(show, settings());
    const col = issues.filter((i) => i.kind === "collision");
    expect(col).toHaveLength(1);
    expect(col[0].count).toBe(31);
    expect(col[0].message).toContain("32-34"); // tampilan 1-based
    expect(kinds(issues)).not.toContain("path-cross"); // sudah tabrakan
    // titik sorot = saat paling dekat (k=32 -> x=20 dan 0? bukan: p=20, q=0 hanya akhir); p=0.625*32=20 ... cek jarak 0
    const [a, b] = col[0].at;
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeCloseTo(0, 6);
  });

  it("sejajar dengan jarak aman: tanpa isu", () => {
    const show = mkShow([
      set("s1", 0, 64, { p: { x: 0, y: 10 }, q: { x: 0, y: 12 } }),
      set("s2", 64, 8, { p: { x: 20, y: 10 }, q: { x: 20, y: 12 } }),
    ]);
    expect(validateShow(show, settings())).toEqual([]);
  });

  it("jarak tepat sama dengan minimum aman (bukan di bawah)", () => {
    const show = mkShow([
      set("s1", 0, 8, { p: { x: 0, y: 10 }, q: { x: 1, y: 10 } }),
      set("s2", 8, 8, { p: { x: 0, y: 10 }, q: { x: 1, y: 10 } }),
    ]);
    expect(validateShow(show, settings({ minDistanceYards: 1 }))).toEqual([]);
    expect(validateShow(show, settings({ minDistanceYards: 1.5 })).map((i) => i.kind)).toEqual(["collision"]);
  });

  it("tabrakan statis di set (hold) dilaporkan per transisi", () => {
    const pos = { p: { x: 5, y: 5 }, q: { x: 5.2, y: 5 } };
    const show = mkShow([set("a", 0, 4, pos), set("b", 4, 4, pos), set("c", 8, 4, pos)]);
    const col = validateShow(show, settings()).filter((i) => i.kind === "collision");
    expect(col.map((c) => [c.setId, c.count])).toEqual([["a", 0], ["b", 5]]); // b: k=0 dilewati (sudah diperiksa di a)
  });
});

describe("jalur menyilang", () => {
  it("menyilang tanpa tabrakan -> path-cross", () => {
    const show = mkShow([
      set("s1", 0, 64, { p: { x: 0, y: 0 }, q: { x: 10, y: 40 } }),
      set("s2", 64, 8, { p: { x: 20, y: 20 }, q: { x: 10, y: 0 } }),
    ]);
    const issues = validateShow(show, settings());
    expect(kinds(issues)).toEqual(["path-cross"]);
    expect(issues[0].at[0].x).toBeCloseTo(10, 6);
    expect(issues[0].at[0].y).toBeCloseTo(10, 6);
    expect(issues[0].performerIds).toEqual(["p", "q"]);
  });

  it("jalur tidak berpotongan -> aman", () => {
    const show = mkShow([
      set("s1", 0, 64, { p: { x: 0, y: 0 }, q: { x: 0, y: 5 } }),
      set("s2", 64, 8, { p: { x: 20, y: 0 }, q: { x: 20, y: 5 } }),
    ]);
    expect(validateShow(show, settings())).toEqual([]);
  });
});

describe("ukuran langkah N-to-5", () => {
  const mk = (dist: number, dur: number) =>
    mkShow([set("s1", 0, dur, { p: { x: 10, y: 10 } }), set("s2", dur, 8, { p: { x: 10 + dist, y: 10 } })]);

  it("tepat N=6 aman (D=6, jarak 5)", () => expect(validateShow(mk(5, 6), settings())).toEqual([]));
  it("N<6 ditandai", () => {
    const issues = validateShow(mk(5.5, 6), settings());
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({ kind: "step-too-large", performerIds: ["p"], count: 0 });
    expect(issues[0].message).toContain("5,5-to-5");
  });
  it("minStepsToFive diubah memengaruhi hasil", () => {
    expect(validateShow(mk(5, 6), settings({ minStepsToFive: 8 }))).toHaveLength(1);
    expect(validateShow(mk(5.5, 6), settings({ minStepsToFive: 5 }))).toEqual([]);
  });
  it("hold (posisi identik) dilewati", () => expect(validateShow(mk(0, 1), settings())).toEqual([]));
});

describe("keluar lapangan", () => {
  it("posisi set di luar lapangan", () => {
    const show = mkShow([set("a", 0, 64, { p: { x: 10, y: 10 } }), set("b", 64, 8, { p: { x: 10, y: 60 } })]);
    const issues = validateShow(show, settings());
    expect(kinds(issues)).toContain("out-of-bounds");
    const o = issues.find((i) => i.kind === "out-of-bounds")!;
    expect(o.performerIds).toEqual(["p"]);
    expect(o.count).toBeGreaterThan(0); // mulai di tengah jalur (y melewati 53,33)
    expect(o.count).toBeLessThanOrEqual(64);
  });
  it("di tengah jalur: count lebih awal dari akhir set", () => {
    const show = mkShow([set("a", 0, 20, { p: { x: 5, y: 10 } }), set("b", 20, 8, { p: { x: -5, y: 10 } })]);
    const o = validateShow(show, settings({ minStepsToFive: 0 })).find((i) => i.kind === "out-of-bounds")!;
    expect(o.count).toBe(11); // x = 5 - 0.5k < 0 saat k = 11
    expect(o.at[0].x).toBeLessThan(0);
  });
  it("set awal di luar -> count awal", () => {
    const show = mkShow([set("a", 8, 20, { p: { x: -2, y: 10 } }), set("b", 28, 8, { p: { x: 5, y: 10 } })]);
    expect(validateShow(show, settings({ minStepsToFive: 0 })).find((i) => i.kind === "out-of-bounds")!.count).toBe(8);
  });
  it("checkBounds=false -> tidak ada isu", () => {
    const show = mkShow([set("a", 0, 20, { p: { x: 5, y: 10 } }), set("b", 20, 8, { p: { x: -5, y: 10 } })]);
    expect(validateShow(show, settings({ checkBounds: false, minStepsToFive: 0 }))).toEqual([]);
  });
  it("lapangan indoor memakai batas indoor", () => {
    const show = mkShow([set("a", 0, 64, { p: { x: 5, y: 5 } }), set("b", 64, 8, { p: { x: 40, y: 5 } })], undefined, "indoor");
    expect(kinds(validateShow(show, settings()))).toContain("out-of-bounds");
  });
  it("satu set: posisi di luar lapangan tetap ditandai", () => {
    const show = mkShow([set("a", 0, 8, { p: { x: -3, y: 5 } })]);
    expect(kinds(validateShow(show, settings()))).toEqual(["out-of-bounds"]);
  });
});

describe("aman dan kasus tepi", () => {
  it("show tepat: tanpa isu", () => {
    const show = mkShow([
      set("a", 0, 16, { p: { x: 10, y: 10 }, q: { x: 15, y: 10 } }),
      set("b", 16, 16, { p: { x: 20, y: 10 }, q: { x: 25, y: 10 } }),
    ]);
    expect(validateShow(show, settings())).toEqual([]);
  });
  it("show kosong", () => expect(validateShow(mkShow([]), settings())).toEqual([]));
  it("satu set tanpa masalah", () => expect(validateShow(mkShow([set("a", 0, 8, { p: { x: 10, y: 10 } })]), settings())).toEqual([]));
  it("satu set dengan dua performer berhimpit -> tabrakan", () =>
    expect(kinds(validateShow(mkShow([set("a", 0, 8, { p: { x: 10, y: 10 }, q: { x: 10, y: 10 } })]), settings()))).toEqual(["collision"]));
  it("satu performer, tidak crash", () => {
    const show = mkShow([set("a", 0, 16, { p: { x: 0, y: 0 } }), set("b", 16, 8, { p: { x: 10, y: 5 } })]);
    expect(validateShow(show, settings())).toEqual([]);
  });
  it("performer hanya ada di sebagian set dilewati", () => {
    const show = mkShow([
      set("a", 0, 64, { p: { x: 0, y: 10 }, q: { x: 20, y: 10 } }),
      set("b", 64, 8, { p: { x: 20, y: 10 } }), // q tidak ada
    ]);
    expect(validateShow(show, settings())).toEqual([]);
  });
  it("durationCounts 0 dan negatif dilewati", () => {
    const pos1 = { p: { x: 0, y: 10 }, q: { x: 0.2, y: 10 } };
    const pos2 = { p: { x: 50, y: 10 }, q: { x: 50.2, y: 10 } };
    expect(validateShow(mkShow([set("a", 0, 0, pos1), set("b", 0, 8, pos2)]), settings())).toEqual([]);
    expect(validateShow(mkShow([set("a", 0, -4, pos1), set("b", 0, 8, pos2)]), settings())).toEqual([]);
    expect(validateShow(mkShow([set("a", 0, NaN, pos1), set("b", 0, 8, pos2)]), settings())).toEqual([]);
  });
  it("koordinat NaN/Infinity tidak crash dan performer itu dilewati", () => {
    const show = mkShow([
      set("a", 0, 16, { p: { x: NaN, y: 10 }, q: { x: 5, y: 5 }, r: { x: 1, y: 1 } }),
      set("b", 16, 16, { p: { x: 5, y: 10 }, q: { x: Infinity, y: 5 }, r: { x: 2, y: 1 } }),
    ]);
    expect(() => validateShow(show, settings())).not.toThrow();
    expect(validateShow(show, settings()).every((i) => !i.performerIds.includes("p") && !i.performerIds.includes("q"))).toBe(true);
  });
  it("jarak minimum 0 menonaktifkan tabrakan", () => {
    const pos = { p: { x: 5, y: 5 }, q: { x: 5, y: 5 } };
    expect(validateShow(mkShow([set("a", 0, 4, pos), set("b", 4, 4, pos)]), settings({ minDistanceYards: 0 }))).toEqual([]);
  });
  it("durasi pecahan: count terakhir (t=1) ikut diperiksa", () => {
    const show = mkShow([
      set("a", 0, 2.5, { p: { x: 0, y: 10 }, q: { x: 3, y: 10 } }),
      set("b", 2.5, 8, { p: { x: 3, y: 10 }, q: { x: 3, y: 10 } }),
    ]);
    expect(kinds(validateShow(show, settings({ minStepsToFive: 0 })))).toContain("collision");
  });
});

describe("urutan dan id", () => {
  const show = () =>
    mkShow([
      set("a", 0, 64, { p: { x: 0, y: 10 }, q: { x: 20, y: 10 }, r: { x: 0, y: 0 } }),
      set("b", 64, 10, { p: { x: 20, y: 10 }, q: { x: 0, y: 10 }, r: { x: 30, y: 0 } }),
      set("c", 74, 8, { p: { x: 20, y: 10 }, q: { x: 0, y: 10 }, r: { x: 30, y: -5 } }),
    ]);
  it("terurut menurut setIndex lalu count", () => {
    const issues = validateShow(show(), settings());
    expect(issues.length).toBeGreaterThanOrEqual(2);
    for (let i = 1; i < issues.length; i++) {
      const a = issues[i - 1];
      const b = issues[i];
      expect(a.setIndex < b.setIndex || (a.setIndex === b.setIndex && a.count <= b.count)).toBe(true);
    }
  });
  it("id stabil antar jalan dan unik", () => {
    const a = validateShow(show(), settings());
    const b = validateShow(show(), settings());
    expect(a.map((i) => i.id)).toEqual(b.map((i) => i.id));
    expect(new Set(a.map((i) => i.id)).size).toBe(a.length);
  });
  it("id isu set awal tidak berubah saat set lain diedit", () => {
    const s = show();
    const before = validateShow(s, settings()).filter((i) => i.setId === "a").map((i) => i.id);
    const edited = { ...s, sets: [s.sets[0], s.sets[1], { ...s.sets[2], positions: { ...s.sets[2].positions, r: { x: 31, y: 1 } } }] };
    expect(validateShow(edited, settings()).filter((i) => i.setId === "a").map((i) => i.id)).toEqual(before);
  });
  it("set tak berurut di array tetap diindeks menurut startCount", () => {
    const s = show();
    const shuffled = { ...s, sets: [s.sets[2], s.sets[0], s.sets[1]] };
    expect(validateShow(shuffled, settings()).map((i) => i.id)).toEqual(validateShow(s, settings()).map((i) => i.id));
  });
});
