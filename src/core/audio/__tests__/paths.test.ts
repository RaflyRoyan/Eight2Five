import { describe, expect, it } from "vitest";
import {
  audioCandidates,
  buildAudioRef,
  dirnameOf,
  fileNameOf,
  isAbsolutePath,
  relativePathBetween,
  resolveAudioRef,
  resolveRelativePath,
} from "../paths";

describe("path dasar", () => {
  it("fileNameOf dan dirnameOf untuk backslash dan slash", () => {
    expect(fileNameOf("C:\\Musik\\Lagu 1.mp3")).toBe("Lagu 1.mp3");
    expect(fileNameOf("/a/b/c.wav")).toBe("c.wav");
    expect(dirnameOf("C:\\Show\\drill.drill")).toBe("C:\\Show");
    expect(dirnameOf("C:/Show/drill.drill")).toBe("C:\\Show");
    expect(dirnameOf("/a/b/c.wav")).toBe("/a/b");
  });
  it("isAbsolutePath", () => {
    expect(isAbsolutePath("C:\\a")).toBe(true);
    expect(isAbsolutePath("\\\\server\\share\\a")).toBe(true);
    expect(isAbsolutePath("/a")).toBe(true);
    expect(isAbsolutePath("a/b")).toBe(false);
  });
});

describe("relativePathBetween", () => {
  it("file di folder yang sama dan subfolder", () => {
    expect(relativePathBetween("C:\\Show", "C:\\Show\\lagu.mp3")).toBe("lagu.mp3");
    expect(relativePathBetween("C:\\Show", "C:\\Show\\audio\\lagu.mp3")).toBe("audio/lagu.mp3");
  });
  it("naik folder dengan ..", () => {
    expect(relativePathBetween("C:\\Show\\2026", "C:\\Musik\\lagu.mp3")).toBe("../../Musik/lagu.mp3");
  });
  it("huruf drive dan nama folder tidak peka huruf besar-kecil di Windows", () => {
    expect(relativePathBetween("c:\\show", "C:\\SHOW\\Lagu.mp3")).toBe("Lagu.mp3");
  });
  it("beda drive -> null", () => {
    expect(relativePathBetween("C:\\Show", "D:\\Musik\\lagu.mp3")).toBeNull();
  });
  it("beda share UNC -> null; share sama -> relatif", () => {
    expect(relativePathBetween("\\\\srv\\a\\x", "\\\\srv\\b\\y.mp3")).toBeNull();
    expect(relativePathBetween("\\\\srv\\a\\x", "\\\\srv\\a\\y.mp3")).toBe("../y.mp3");
  });
  it("salah satu bukan absolut -> null", () => {
    expect(relativePathBetween("Show", "C:\\a.mp3")).toBeNull();
  });
  it("folder sama persis -> '.'", () => {
    expect(relativePathBetween("C:\\a", "C:\\a")).toBe(".");
  });
});

describe("resolveRelativePath", () => {
  it("gabung dan normalisasi .. dengan gaya backslash", () => {
    expect(resolveRelativePath("C:\\Show\\2026", "../../Musik/lagu.mp3")).toBe("C:\\Musik\\lagu.mp3");
    expect(resolveRelativePath("C:\\Show", "audio/lagu.mp3")).toBe("C:\\Show\\audio\\lagu.mp3");
  });
  it("POSIX tetap slash", () => {
    expect(resolveRelativePath("/home/u/show", "../m/x.mp3")).toBe("/home/u/m/x.mp3");
  });
  it("tidak keluar dari root drive", () => {
    expect(resolveRelativePath("C:\\a", "../../../x.mp3")).toBe("C:\\x.mp3");
  });
  it("relatif -> resolve roundtrip", () => {
    const rel = relativePathBetween("C:\\Proj\\show", "C:\\Proj\\musik\\a b.mp3")!;
    expect(resolveRelativePath("C:\\Proj\\show", rel)).toBe("C:\\Proj\\musik\\a b.mp3");
  });
});

describe("buildAudioRef", () => {
  it("file .drill sudah tersimpan: relatif + absolut", () => {
    const r = buildAudioRef("C:\\Show\\audio\\lagu.mp3", "C:\\Show\\a.drill", 1.5);
    expect(r).toEqual({ fileName: "lagu.mp3", relativePath: "audio/lagu.mp3", absolutePath: "C:\\Show\\audio\\lagu.mp3", offsetSeconds: 1.5 });
  });
  it(".drill belum tersimpan: relativePath null, absolut tetap", () => {
    const r = buildAudioRef("C:\\Show\\lagu.mp3", null);
    expect(r.relativePath).toBeNull();
    expect(r.absolutePath).toBe("C:\\Show\\lagu.mp3");
    expect(r.offsetSeconds).toBe(0);
  });
  it("beda drive: relativePath null", () => {
    expect(buildAudioRef("D:\\m\\l.mp3", "C:\\Show\\a.drill").relativePath).toBeNull();
  });
});

describe("audioCandidates & resolveAudioRef", () => {
  const ref = { fileName: "l.mp3", relativePath: "audio/l.mp3", absolutePath: "C:\\Lama\\audio\\l.mp3", offsetSeconds: 0 };
  it("relatif dulu, lalu absolut", () => {
    expect(audioCandidates(ref, "C:\\Baru\\a.drill")).toEqual(["C:\\Baru\\audio\\l.mp3", "C:\\Lama\\audio\\l.mp3"]);
  });
  it("tanpa drillPath hanya absolut; duplikat (beda huruf) dibuang", () => {
    expect(audioCandidates(ref, null)).toEqual(["C:\\Lama\\audio\\l.mp3"]);
    expect(audioCandidates({ ...ref, relativePath: "../Lama/audio/l.mp3" }, "c:\\lama\\x.drill")).toHaveLength(1);
  });
  it("found lewat relatif", async () => {
    const r = await resolveAudioRef(ref, "C:\\Baru\\a.drill", async (p) => p === "C:\\Baru\\audio\\l.mp3");
    expect(r).toEqual({ status: "found", path: "C:\\Baru\\audio\\l.mp3" });
  });
  it("found lewat cadangan absolut", async () => {
    const r = await resolveAudioRef(ref, "C:\\Baru\\a.drill", async (p) => p === "C:\\Lama\\audio\\l.mp3");
    expect(r).toEqual({ status: "found", path: "C:\\Lama\\audio\\l.mp3" });
  });
  it("hilang -> missing membawa ref", async () => {
    const r = await resolveAudioRef(ref, "C:\\Baru\\a.drill", async () => false);
    expect(r).toEqual({ status: "missing", ref });
  });
  it("tanpa path sama sekali -> missing tanpa crash", async () => {
    const r = await resolveAudioRef({ ...ref, relativePath: null, absolutePath: null }, null, async () => true);
    expect(r.status).toBe("missing");
  });
});
