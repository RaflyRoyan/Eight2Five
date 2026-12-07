/**
 * Tabel kasus uji notasi (football, 8-to-5, 1 step = 0.625 yd, pembulatan 0.5 step).
 * Koordinat: x yard dari ujung kiri (goal line kiri = 10, 50 yd line = 60, goal line kanan = 110),
 * y yard dari front side line. Front hash = 20, back hash = 33.3333, back side line = 53.3333.
 * Ujung "AMBIGU" = keputusan konvensi menunggu pemilik produk (lihat laporan).
 */
import { describe, expect, it } from "vitest";
import { toNotation } from "../notation";

const S = 0.625; // 1 step dalam yard

describe("horizontal (x)", () => {
  const cases: [string, number, string][] = [
    // — tepat di garis —
    ["tepat di 50 (tengah lapangan)", 60, "On 50 yard line"],
    ["tepat di 35 Side 1", 45, "On 35 yard line (Side 1)"],
    ["tepat di 35 Side 2", 75, "On 35 yard line (Side 2)"],
    ["tepat di 5 Side 1", 15, "On 5 yard line (Side 1)"],
    ["tepat di goal line kiri", 10, "On 0 yard line (Side 1)"],
    ["tepat di goal line kanan", 110, "On 0 yard line (Side 2)"],
    // — dekat garis: inside = ke arah 50, outside = ke arah goal line —
    ["2 step inside 35 Side 1", 45 + 2 * S, "2 steps inside 35 yard line (Side 1)"],
    ["2 step outside 35 Side 1", 45 - 2 * S, "2 steps outside 35 yard line (Side 1)"],
    ["2 step inside 35 Side 2 (cermin)", 75 - 2 * S, "2 steps inside 35 yard line (Side 2)"],
    ["2 step outside 35 Side 2 (cermin)", 75 + 2 * S, "2 steps outside 35 yard line (Side 2)"],
    ["1 step (tunggal)", 45 + S, "1 step inside 35 yard line (Side 1)"],
    ["pembulatan 0.5 step", 45 + 0.5 * S, "0.5 steps inside 35 yard line (Side 1)"],
    ["pembulatan ke bawah (0.2 step → On)", 45 + 0.2 * S, "On 35 yard line (Side 1)"],
    // — di antara garis (maks 4 step dari garis terdekat) —
    ["4.5 step dari 35 → lebih dekat 40", 45 + 4.5 * S, "3.5 steps outside 40 yard line (Side 1)"],
    // — sekitar 50: sisi ditentukan x —
    ["1 step di sisi 1 dari 50", 60 - S, "1 step Side 1 of 50 yard line"],
    ["1 step di sisi 2 dari 50", 60 + S, "1 step Side 2 of 50 yard line"],
    // — di antara garis tepat di tengah (4 step): simetris antar sisi —
    ["tie 4 step Side 1 (x=47.5)", 47.5, "4 steps inside 35 yard line (Side 1)"], // keputusan DECISIONS.md
    ["tie 4 step Side 2 (x=72.5)", 72.5, "4 steps inside 35 yard line (Side 2)"], // keputusan DECISIONS.md
    // — di luar garis gawang (end zone) / di luar lapangan —
    ["end zone kiri 8 step", 10 - 8 * S, "8 steps outside 0 yard line (Side 1)"],
    ["end zone kanan 8 step", 110 + 8 * S, "8 steps outside 0 yard line (Side 2)"],
    ["di luar batas lapangan", -2, "19 steps outside 0 yard line (Side 1)"], // 12 yd dari goal line = 19.2 step
  ];
  it.each(cases)("%s", (_n, x, expected) => {
    expect(toNotation({ x, y: 20 }).x).toBe(expected);
  });

  it("simetris: x dan (120 - x) memberi kalimat sama kecuali Side", () => {
    for (const x of [11, 17.3, 23.4375, 44.1, 47.5, 59.5]) {
      const a = toNotation({ x, y: 20 }).x.replace("Side 1", "Side N");
      const b = toNotation({ x: 120 - x, y: 20 }).x.replace("Side 2", "Side N");
      expect(b).toBe(a);
    }
  });
});

describe("vertical (y)", () => {
  const FH = 20;
  const BH = 160 / 3 - 20; // 33.3333
  const BS = 160 / 3;
  const cases: [string, number, string][] = [
    ["tepat di front side line", 0, "On front side line"],
    ["tepat di front hash", FH, "On front hash"],
    ["tepat di back hash", BH, "On back hash"],
    ["tepat di back side line", BS, "On back side line"],
    ["3 step di belakang front hash", FH + 3 * S, "3 steps behind front hash"],
    ["3 step di depan front hash (di dalam hash)", FH - 3 * S, "3 steps in front of front hash"],
    ["3 step di depan back hash (di dalam hash)", BH - 3 * S, "3 steps in front of back hash"],
    ["3 step di belakang back hash (di luar hash)", BH + 3 * S, "3 steps behind back hash"],
    ["dekat front side line", 4 * S, "4 steps behind front side line"],
    ["dekat back side line", BS - 4 * S, "4 steps in front of back side line"],
    ["antara side line dan front hash, lebih dekat hash", 15, "8 steps in front of front hash"],
    ["tengah lapangan (antar hash) condong ke front", BS / 2 - 0.1, "10.5 steps behind front hash"],
    ["tengah lapangan (antar hash) condong ke back", BS / 2 + 0.1, "10.5 steps in front of back hash"],
    ["di luar lapangan depan", -1, "1.5 steps in front of front side line"],
    ["di luar lapangan belakang", BS + 1, "1.5 steps behind back side line"],
  ];
  it.each(cases)("%s", (_n, y, expected) => {
    expect(toNotation({ x: 60, y }).y).toBe(expected);
  });
});

describe("gabungan titik umum", () => {
  it("tengah lapangan: 50 yd line, tepat di antara hash", () => {
    const n = toNotation({ x: 60, y: 160 / 6 });
    expect(n.x).toBe("On 50 yard line");
    expect(n.y).toMatch(/10\.5 steps/);
  });
});

describe("opsi notasi: hash standard dan presisi", () => {
  it("hash high school (53'4\" = 17.78 yd) dan NFL (70'9\" = 23.58 yd)", () => {
    expect(toNotation({ x: 60, y: 160 / 9 }, "football", { hash: "highschool" }).y).toBe("On front hash");
    expect(toNotation({ x: 60, y: 160 / 3 - 160 / 9 }, "football", { hash: "highschool" }).y).toBe("On back hash");
    expect(toNotation({ x: 60, y: 70.75 / 3 }, "football", { hash: "nfl" }).y).toBe("On front hash");
    // y=20 adalah front hash college, tapi bukan hash NFL
    expect(toNotation({ x: 60, y: 20 }, "football", { hash: "nfl" }).y).toBe("5.5 steps in front of front hash");
  });
  it("default hash = college", () => {
    expect(toNotation({ x: 60, y: 20 }).y).toBe(toNotation({ x: 60, y: 20 }, "football", { hash: "college" }).y);
  });
  it("presisi 1 step membulatkan ke step penuh", () => {
    expect(toNotation({ x: 45 + 1.5 * S, y: 20 }, "football", { stepPrecision: 1 }).x).toBe("2 steps inside 35 yard line (Side 1)");
    expect(toNotation({ x: 45 + 0.4 * S, y: 20 }, "football", { stepPrecision: 1 }).x).toBe("On 35 yard line (Side 1)");
    expect(toNotation({ x: 45 + 1.5 * S, y: 20 }).x).toBe("1.5 steps inside 35 yard line (Side 1)");
  });
});
