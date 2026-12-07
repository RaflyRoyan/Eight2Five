import { describe, expect, it } from "vitest";
import type { DrillSet, Show } from "../../model";
import { ValidationSession, validateShow } from "../validator";
import { mkShow, set, settings } from "./helpers";

/** show n performer x m set, grid 2 yd, tiap set geser kecil (aman). */
function bigShow(n: number, m: number, seed = 1): Show {
  let s = seed;
  const rnd = () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
  const cols = 20;
  const sets: DrillSet[] = [];
  for (let k = 0; k < m; k++) {
    const positions: DrillSet["positions"] = {};
    for (let i = 0; i < n; i++) {
      positions[`p${i}`] = { x: 10 + (i % cols) * 4 + (k % 2) * 1.5 + rnd() * 0.2, y: 5 + Math.floor(i / cols) * 4 + (k % 3) * 0.5 };
    }
    sets.push(set(`s${k}`, k * 16, 16, positions));
  }
  return mkShow(sets);
}

describe("cache per transisi", () => {
  const show = bigShow(20, 6);
  it("jalan kedua tanpa perubahan: semua dari cache", () => {
    const ss = new ValidationSession();
    const a = ss.validate(show, settings());
    expect(ss.stats).toEqual({ transitions: 5, computed: 5, cached: 0 });
    const b = ss.validate(show, settings());
    expect(ss.stats).toEqual({ transitions: 5, computed: 0, cached: 5 });
    expect(b).toEqual(a);
  });
  it("isi sama dengan objek baru juga cache hit (kunci dari isi)", () => {
    const ss = new ValidationSession();
    ss.validate(show, settings());
    const clone = JSON.parse(JSON.stringify(show)) as Show;
    ss.validate(clone, settings());
    expect(ss.stats.computed).toBe(0);
  });
  it("satu set tengah diubah: hanya 2 transisi terkait dihitung ulang", () => {
    const ss = new ValidationSession();
    ss.validate(show, settings());
    const sets = [...show.sets];
    sets[2] = { ...sets[2], positions: { ...sets[2].positions, p0: { x: 1, y: 1 } } };
    ss.validate({ ...show, sets }, settings());
    expect(ss.stats.computed).toBe(2);
    expect(ss.stats.cached).toBe(3);
  });
  it("set pertama diubah: 1 transisi; set terakhir: 1 transisi", () => {
    const ss = new ValidationSession();
    ss.validate(show, settings());
    let sets = [...show.sets];
    sets[0] = { ...sets[0], positions: { ...sets[0].positions, p0: { x: 1, y: 1 } } };
    ss.validate({ ...show, sets }, settings());
    expect(ss.stats.computed).toBe(1);
    sets = [...sets];
    sets[5] = { ...sets[5], positions: { ...sets[5].positions, p0: { x: 2, y: 2 } } };
    ss.validate({ ...show, sets }, settings());
    expect(ss.stats.computed).toBe(1);
  });
  it("durasi berubah: transisi itu saja dihitung ulang", () => {
    const ss = new ValidationSession();
    ss.validate(show, settings());
    const sets = [...show.sets];
    sets[3] = { ...sets[3], durationCounts: 8 };
    ss.validate({ ...show, sets }, settings());
    expect(ss.stats.computed).toBe(1);
  });
  it("pengaturan diubah: semua dihitung ulang dan hasil mengikuti", () => {
    const ss = new ValidationSession();
    const none = ss.validate(show, settings());
    const strict = ss.validate(show, settings({ minStepsToFive: 100 }));
    expect(ss.stats.computed).toBe(5);
    expect(strict.length).toBeGreaterThan(none.length);
    ss.validate(show, settings());
    expect(ss.stats.computed).toBe(5); // entri lama sudah dibuang
  });
  it("rename performer tidak memicu hitung ulang, pesan memakai label baru", () => {
    const small = mkShow([
      set("a", 0, 4, { p: { x: 5, y: 5 }, q: { x: 5.2, y: 5 } }),
      set("b", 4, 4, { p: { x: 5, y: 5 }, q: { x: 5.2, y: 5 } }),
    ]);
    const ss = new ValidationSession();
    const a = ss.validate(small, settings());
    const renamed = { ...small, performers: small.performers.map((p) => (p.id === "p" ? { ...p, label: "Zed" } : p)) };
    const b = ss.validate(renamed, settings());
    expect(ss.stats.computed).toBe(0);
    expect(a[0].message).toContain("P ");
    expect(b[0].message).toContain("Zed");
  });
  it("hasil cache identik dengan validator tanpa cache", () => {
    const ss = new ValidationSession();
    ss.validate(show, settings());
    expect(ss.validate(show, settings({ minDistanceYards: 3 }))).toEqual(validateShow(show, settings({ minDistanceYards: 3 })));
  });
});

describe("validateAsync", () => {
  const show = bigShow(20, 6);
  it("sama dengan sinkron dan yield antar transisi", async () => {
    let yields = 0;
    const ss = new ValidationSession();
    const r = await ss.validateAsync(show, settings({ minStepsToFive: 100 }), {
      budgetMs: 0,
      yieldFn: async () => void yields++,
    });
    expect(r).toEqual(validateShow(show, settings({ minStepsToFive: 100 })));
    expect(yields).toBeGreaterThan(0);
  });
  it("dibatalkan -> null", async () => {
    const ss = new ValidationSession();
    expect(await ss.validateAsync(show, settings(), { isCancelled: () => true })).toBeNull();
  });
});

describe("performa 200 performer x 20 set", () => {
  it("hitung penuh dan hitung ulang satu set (cek kasar)", () => {
    const show = bigShow(200, 20);
    const ss = new ValidationSession();
    const t0 = performance.now();
    const issues = ss.validate(show, settings());
    const full = performance.now() - t0;
    const sets = [...show.sets];
    sets[10] = { ...sets[10], positions: { ...sets[10].positions, p0: { x: 70, y: 40 } } };
    const t1 = performance.now();
    ss.validate({ ...show, sets }, settings());
    const incr = performance.now() - t1;
    console.log(`[perf] 200x20: penuh ${full.toFixed(0)} ms (${issues.length} isu), ulang 1 set ${incr.toFixed(0)} ms, computed=${ss.stats.computed}`);
    expect(ss.stats.computed).toBe(2);
    expect(full).toBeLessThan(15000);
    expect(incr).toBeLessThan(full);
  });
  it("kasus berat: tiap set mengacak slot (banyak persilangan/tabrakan)", () => {
    const base = bigShow(200, 20);
    let seed = 7;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
    const slots = Object.values(base.sets[0].positions);
    const sets = base.sets.map((st) => {
      const perm = [...slots].sort(() => rnd() - 0.5);
      const positions: DrillSet["positions"] = {};
      Object.keys(st.positions).forEach((id, i) => (positions[id] = perm[i]));
      return { ...st, positions };
    });
    const ss = new ValidationSession();
    const t0 = performance.now();
    const issues = ss.validate({ ...base, sets }, settings());
    const full = performance.now() - t0;
    console.log(`[perf] 200x20 acak: penuh ${full.toFixed(0)} ms (${issues.length} isu)`);
    expect(issues.length).toBeGreaterThan(100);
    expect(full).toBeLessThan(15000);
  });
});
