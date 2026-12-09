import type { TimeSignature } from "../model";
import { inflate } from "./zip";

/**
 * Pembaca teks PDF seadanya (tanpa dependensi). PDF partitur hanya berisi gambar not, jadi yang terbaca
 * hanya teks biasa seperti "♩ = 120" atau "Tempo: 96". Hasilnya petunjuk, bukan struktur birama.
 */

const latin1 = (b: Uint8Array) => new TextDecoder("latin1").decode(b);

async function streams(bytes: Uint8Array): Promise<Uint8Array[]> {
  const text = latin1(bytes);
  const out: Uint8Array[] = [];
  const re = /stream\r?\n/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const start = m.index + m[0].length;
    const end = text.indexOf("endstream", start);
    if (end < 0) break;
    const dictStart = text.lastIndexOf("<<", m.index);
    const dict = dictStart >= 0 ? text.slice(dictStart, m.index) : "";
    let raw = bytes.subarray(start, end);
    if (/\/FlateDecode/.test(dict)) {
      try {
        raw = await inflate(raw, "deflate");
      } catch {
        re.lastIndex = end;
        continue;
      }
    }
    out.push(raw);
    re.lastIndex = end;
  }
  return out;
}

function parseCMaps(chunks: string[]): Map<number, string> {
  const map = new Map<number, string>();
  const uni = (hex: string) => {
    let s = "";
    for (let i = 0; i + 3 < hex.length; i += 4) s += String.fromCharCode(parseInt(hex.slice(i, i + 4), 16));
    return s;
  };
  for (const c of chunks) {
    if (!c.includes("beginbf")) continue;
    for (const blk of c.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) {
      for (const p of blk[1].matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g)) map.set(parseInt(p[1], 16), uni(p[2]));
    }
    for (const blk of c.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
      for (const p of blk[1].matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g)) {
        const lo = parseInt(p[1], 16);
        const hi = Math.min(parseInt(p[2], 16), lo + 512);
        const base = parseInt(p[3], 16);
        for (let k = lo; k <= hi; k++) map.set(k, String.fromCharCode(base + (k - lo)));
      }
    }
  }
  return map;
}

function unescapeLiteral(s: string): string {
  return s.replace(/\\([nrtbf()\\]|[0-7]{1,3})/g, (_, e: string) => {
    if (/^[0-7]+$/.test(e)) return String.fromCharCode(parseInt(e, 8));
    return ({ n: "\n", r: "\r", t: "\t", b: "\b", f: "\f" } as Record<string, string>)[e] ?? e;
  });
}

/** Gabungkan semua string teks di content stream; cmap dipakai untuk string heksa 2-byte. */
function extractText(content: string, cmap: Map<number, string>): string {
  const parts: string[] = [];
  const tokenRe = /\(((?:\\.|[^\\()])*)\)|<([0-9a-fA-F\s]+)>|(-?\d+(?:\.\d+)?)|(Tj|TJ|T\*|Td|TD|Tm|ET|')/g;
  let m: RegExpExecArray | null;
  while ((m = tokenRe.exec(content))) {
    if (m[1] !== undefined) parts.push(unescapeLiteral(m[1]));
    else if (m[2] !== undefined) {
      const hex = m[2].replace(/\s+/g, "");
      if (hex.length % 4 === 0 && cmap.size) {
        let s = "";
        for (let i = 0; i < hex.length; i += 4) s += cmap.get(parseInt(hex.slice(i, i + 4), 16)) ?? "";
        parts.push(s);
      } else {
        let s = "";
        for (let i = 0; i + 1 < hex.length; i += 2) s += String.fromCharCode(parseInt(hex.slice(i, i + 2), 16));
        parts.push(s);
      }
    } else if (m[3] !== undefined) {
      if (Number(m[3]) < -250) parts.push(" "); // kerning besar di TJ = spasi
    } else if (m[4] === "Tj" || m[4] === "TJ" || m[4] === "ET" || m[4] === "Td" || m[4] === "TD" || m[4] === "T*" || m[4] === "Tm") parts.push(" ");
  }
  return parts.join("").replace(/\s+/g, " ").trim();
}

export interface PdfHints {
  tempos: number[];
  timeSignatures: TimeSignature[];
}

export function findHints(text: string): PdfHints {
  const tempos: number[] = [];
  const add = (n: number) => {
    if (n >= 30 && n <= 300 && !tempos.includes(n)) tempos.push(n);
  };
  for (const m of text.matchAll(/\b(?:tempo|bpm|mm|m\.m\.)\s*[:=]?\s*(\d{2,3})\b/gi)) add(Number(m[1]));
  for (const m of text.matchAll(/=\s*(\d{2,3})\b/g)) add(Number(m[1]));
  const timeSignatures: TimeSignature[] = [];
  for (const m of text.matchAll(/\b(\d{1,2})\s*\/\s*(2|4|8|16)\b/g)) {
    const beats = Number(m[1]);
    const unit = Number(m[2]);
    if (beats >= 1 && beats <= 16 && !timeSignatures.some((t) => t.beats === beats && t.unit === unit)) timeSignatures.push({ beats, unit });
  }
  return { tempos, timeSignatures };
}

export async function readPdfHints(bytes: Uint8Array): Promise<PdfHints> {
  if (latin1(bytes.subarray(0, 8)).indexOf("%PDF") < 0) throw new Error("Bukan berkas PDF.");
  const chunks = (await streams(bytes)).map(latin1);
  const cmap = parseCMaps(chunks);
  const texts = chunks.filter((c) => /\bBT\b/.test(c)).map((c) => extractText(c, cmap));
  return findHints(texts.join(" \n "));
}
