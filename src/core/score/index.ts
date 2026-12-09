import { parseMuseScore } from "./musescore";
import { parseMusicXml } from "./musicxml";
import { readPdfHints, type PdfHints } from "./pdfText";
import type { ParsedScore } from "./types";
import { extractZipEntry, listZip } from "./zip";
import { parseXml } from "./xml";

export * from "./types";
export * from "./timing";
export { parseMusicXml } from "./musicxml";
export { parseMuseScore } from "./musescore";
export type { PdfHints } from "./pdfText";

export const SCORE_EXTENSIONS = ["mscz", "mscx", "mxl", "musicxml", "xml", "pdf", "sib"] as const;

export type ScoreImport =
  | { kind: "score"; parsed: ParsedScore }
  | { kind: "pdf"; hints: PdfHints };

const ext = (name: string) => name.toLowerCase().split(".").pop() ?? "";
const utf8 = (b: Uint8Array) => new TextDecoder("utf-8").decode(b);

/** Baca berkas partitur dari byte. Melempar Error berpesan Indonesia bila format tidak bisa dibaca. */
export async function readScoreFile(name: string, bytes: Uint8Array): Promise<ScoreImport> {
  const e = ext(name);
  if (e === "sib") {
    throw new Error("Berkas Sibelius (.sib) berformat tertutup dan tidak bisa dibaca langsung. Di Sibelius: Berkas > Ekspor > MusicXML, lalu impor berkas .musicxml/.mxl itu.");
  }
  if (e === "pdf") return { kind: "pdf", hints: await readPdfHints(bytes) };
  if (e === "mscz" || e === "mxl") {
    const entries = listZip(bytes);
    if (e === "mscz") {
      const ent = entries.find((x) => x.name.toLowerCase().endsWith(".mscx"));
      if (!ent) throw new Error("Berkas .mscz tidak memuat skor .mscx.");
      return { kind: "score", parsed: parseMuseScore(utf8(await extractZipEntry(bytes, ent))) };
    }
    let target = entries.find((x) => /\.(musicxml|xml)$/i.test(x.name) && !/^META-INF\//i.test(x.name));
    const container = entries.find((x) => x.name === "META-INF/container.xml");
    if (container) {
      const rf = findRootfile(utf8(await extractZipEntry(bytes, container)));
      target = entries.find((x) => x.name === rf) ?? target;
    }
    if (!target) throw new Error("Berkas .mxl tidak memuat MusicXML.");
    return { kind: "score", parsed: parseMusicXml(utf8(await extractZipEntry(bytes, target))) };
  }
  if (e === "mscx") return { kind: "score", parsed: parseMuseScore(utf8(bytes)) };
  if (e === "musicxml" || e === "xml") {
    const text = utf8(bytes);
    const root = parseXml(text);
    return { kind: "score", parsed: root.name === "museScore" ? parseMuseScore(text) : parseMusicXml(text) };
  }
  throw new Error(`Format .${e} tidak didukung. Pakai .mscz, .mscx, .mxl, .musicxml, atau .pdf.`);
}

function findRootfile(containerXml: string): string | undefined {
  const root = parseXml(containerXml);
  const walk = (n: typeof root): string | undefined => {
    if (n.name === "rootfile" && n.attrs["full-path"]) return n.attrs["full-path"];
    for (const c of n.children) {
      const r = walk(c);
      if (r) return r;
    }
    return undefined;
  };
  return walk(root);
}
