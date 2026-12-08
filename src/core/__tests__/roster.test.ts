import { describe, expect, it } from "vitest";
import { addGroup, addPerformer, applyRosterCsv, assignGroup, createEmptyShow, deleteGroup, parseCsv, parseShow, rosterToCsv, serializeShow, updateGroup, updatePerformer } from "../index";

function base() {
  let s = createEmptyShow();
  s = addPerformer(s, "set-1", { x: 10, y: 10 }, "a");
  s = addPerformer(s, "set-1", { x: 12, y: 10 }, "b");
  return s;
}

describe("roster", () => {
  it("updatePerformer menyimpan nama/instrumen dan membuang yang kosong", () => {
    let s = updatePerformer(base(), "a", { name: "Budi", instrument: "Trumpet" });
    expect(s.performers[0]).toMatchObject({ name: "Budi", instrument: "Trumpet" });
    s = updatePerformer(s, "a", { name: "" });
    expect("name" in s.performers[0]).toBe(false);
  });

  it("grup: assign memakai warna grup, ubah warna grup mengubah anggota, hapus melepas", () => {
    let s = addGroup(base(), "Brass", "g1");
    s = assignGroup(s, ["a"], "g1");
    expect(s.performers[0].groupId).toBe("g1");
    expect(s.performers[0].color).toBe(s.groups[0].color);
    s = updateGroup(s, "g1", { color: "#123456" });
    expect(s.performers[0].color).toBe("#123456");
    expect(s.performers[1].color).not.toBe("#123456");
    s = deleteGroup(s, "g1");
    expect(s.groups).toHaveLength(0);
    expect(s.performers[0].groupId).toBeUndefined();
    expect(s.performers[0].color).toBe("#123456");
  });

  it("assignGroup ke grup yang tidak ada diabaikan", () => {
    const s = base();
    expect(assignGroup(s, ["a"], "nope")).toBe(s);
  });

  it("parseCsv: kutip, koma di dalam sel, titik koma, BOM, baris kosong", () => {
    expect(parseCsv('﻿kode,nama\r\n1,"Budi, S."\r\n\r\n2,"Si ""X"""\r\n')).toEqual([["kode", "nama"], ["1", "Budi, S."], ["2", 'Si "X"']]);
    expect(parseCsv("a;b\n1;2")).toEqual([["a", "b"], ["1", "2"]]);
  });

  it("CSV round trip dan impor membuat grup baru", () => {
    let s = base();
    const r = applyRosterCsv(s, "kode,nama,instrumen,grup\n1,Budi,Trumpet,Brass\n2,Sari,Flute,\n9,Hantu,,\n");
    expect(r.matched).toBe(2);
    expect(r.unmatched).toEqual(["9"]);
    expect(r.groupsCreated).toBe(1);
    s = r.show;
    expect(s.performers[0]).toMatchObject({ name: "Budi", instrument: "Trumpet" });
    expect(s.performers[0].groupId).toBe(s.groups[0].id);
    expect(s.performers[1].groupId).toBeUndefined();
    const csv = rosterToCsv(s);
    expect(csv.split("\r\n")[1]).toBe("1,Budi,Trumpet,Brass");
    // impor ulang tidak membuat grup ganda
    expect(applyRosterCsv(s, csv).groupsCreated).toBe(0);
  });

  it("kolom kosong tidak menimpa data lama", () => {
    let s = updatePerformer(base(), "a", { name: "Budi" });
    s = applyRosterCsv(s, "1,,Tuba,").show;
    expect(s.performers[0]).toMatchObject({ name: "Budi", instrument: "Tuba" });
  });
});

describe("format v4", () => {
  it("round trip membawa groups, name, groupId, notes", () => {
    let s = addGroup(base(), "Guard", "g1");
    s = assignGroup(updatePerformer(s, "a", { name: "Budi" }), ["a"], "g1");
    s = { ...s, sets: [{ ...s.sets[0], notes: "Mulai dari kiri" }] };
    const back = parseShow(serializeShow(s));
    expect(back).toEqual(s);
  });

  it("file v3 dimigrasi ke v4 dengan groups kosong", () => {
    const s = createEmptyShow();
    const { groups: _g, ...v3 } = s;
    const back = parseShow(JSON.stringify({ version: 3, show: v3 }));
    expect(back.groups).toEqual([]);
  });

  it("performer dengan grup tidak dikenal ditolak", () => {
    const s = base();
    s.performers[0] = { ...s.performers[0], groupId: "ghost" };
    expect(() => parseShow(serializeShow(s))).toThrow(/grup/);
  });
});
