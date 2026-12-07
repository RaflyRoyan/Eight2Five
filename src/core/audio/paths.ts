import type { AudioResolveResult } from "../contracts";
import type { AudioRef } from "../model";

/**
 * Path murni (tanpa Node `path`, tanpa Tauri). Mendukung path Windows (drive, backslash, UNC) dan POSIX.
 * Path relatif disimpan dengan pemisah "/" supaya portabel; hasil resolusi memakai gaya path dasar.
 */
interface Parsed {
  /** "C:" (huruf besar), "//server/share", "/" , atau "" (relatif). */
  root: string;
  segments: string[];
  windows: boolean;
}

function parse(path: string): Parsed {
  const p = path.replace(/\\/g, "/");
  let root = "";
  let rest = p;
  let windows = path.includes("\\");
  const drive = /^([A-Za-z]):(\/|$)/.exec(p);
  const unc = /^\/\/([^/]+)\/([^/]+)(\/|$)/.exec(p);
  if (drive) {
    root = drive[1].toUpperCase() + ":";
    rest = p.slice(2);
    windows = true;
  } else if (unc) {
    root = `//${unc[1].toLowerCase()}/${unc[2].toLowerCase()}`;
    rest = p.slice(root.length);
    windows = true;
  } else if (p.startsWith("/")) {
    root = "/";
  }
  const segments: string[] = [];
  for (const s of rest.split("/")) {
    if (s === "" || s === ".") continue;
    if (s === ".." && segments.length > 0 && segments[segments.length - 1] !== "..") segments.pop();
    else if (s === ".." && root !== "") continue; // di atas root: abaikan
    else segments.push(s);
  }
  return { root, segments, windows };
}

function format(p: Parsed, preferBackslash: boolean): string {
  const sep = preferBackslash ? "\\" : "/";
  const body = p.segments.join(sep);
  if (p.root === "") return body;
  if (p.root === "/") return "/" + body;
  if (p.root.startsWith("//")) return (preferBackslash ? "\\\\" + p.root.slice(2).replace(/\//g, "\\") : p.root) + (body ? sep + body : "");
  return p.root + sep + body; // "C:" + "\" + ...
}

export function isAbsolutePath(path: string): boolean {
  const p = parse(path);
  return p.root !== "";
}

export function fileNameOf(path: string): string {
  const p = path.replace(/\\/g, "/");
  return p.slice(p.lastIndexOf("/") + 1);
}

/** Folder induk. Path tanpa folder → "". */
export function dirnameOf(path: string): string {
  const p = parse(path);
  const out: Parsed = { ...p, segments: p.segments.slice(0, -1) };
  return format(out, p.windows);
}

const same = (a: string, b: string, ci: boolean) => (ci ? a.toLowerCase() === b.toLowerCase() : a === b);

/**
 * Path relatif (pemisah "/") dari folder `fromDir` ke `toPath`. null bila tidak mungkin (beda drive/share, atau salah satu bukan absolut).
 * Windows (drive/UNC): perbandingan segmen tidak peka huruf besar-kecil.
 */
export function relativePathBetween(fromDir: string, toPath: string): string | null {
  const a = parse(fromDir);
  const b = parse(toPath);
  if (a.root === "" || b.root === "") return null;
  if (a.root !== b.root) return null;
  const ci = a.windows || b.windows;
  let i = 0;
  while (i < a.segments.length && i < b.segments.length && same(a.segments[i], b.segments[i], ci)) i++;
  const up = a.segments.length - i;
  const parts = [...Array<string>(up).fill(".."), ...b.segments.slice(i)];
  return parts.length === 0 ? "." : parts.join("/");
}

/** Gabungkan folder .drill dan path relatif. Gaya pemisah mengikuti `baseDir` (backslash bila Windows). */
export function resolveRelativePath(baseDir: string, relative: string): string {
  const base = parse(baseDir);
  const rel = parse(relative);
  if (rel.root !== "") return format(rel, relative.includes("\\") || rel.windows);
  const segments: string[] = [];
  for (const s of [...base.segments, ...rel.segments]) {
    if (s !== "..") segments.push(s);
    else if (segments.length > 0 && segments[segments.length - 1] !== "..") segments.pop();
    else if (base.root === "") segments.push(s);
  }
  const out: Parsed = { root: base.root, segments, windows: base.windows };
  return format(out, base.windows);
}

/**
 * Bangun AudioRef untuk file audio yang baru dipilih. `drillPath` null (belum tersimpan) atau beda drive →
 * relativePath null; absolutePath selalu diisi sebagai petunjuk cadangan.
 */
export function buildAudioRef(audioPath: string, drillPath: string | null, offsetSeconds = 0): AudioRef {
  const relativePath = drillPath ? relativePathBetween(dirnameOf(drillPath), audioPath) : null;
  return { fileName: fileNameOf(audioPath), relativePath, absolutePath: audioPath, offsetSeconds };
}

/** Urutan percobaan: relatif terhadap .drill dulu, lalu path absolut cadangan. Tanpa duplikat. */
export function audioCandidates(ref: AudioRef, drillPath: string | null): string[] {
  const out: string[] = [];
  if (ref.relativePath && drillPath) out.push(resolveRelativePath(dirnameOf(drillPath), ref.relativePath));
  if (ref.absolutePath) out.push(ref.absolutePath);
  return out.filter((p, i) => out.findIndex((q) => parse(q).root === parse(p).root && format(parse(q), true).toLowerCase() === format(parse(p), true).toLowerCase()) === i);
}

/** Cari file audio. `exists` diinjeksi (bisa membaca file sekaligus); error di dalamnya dilempar apa adanya. */
export async function resolveAudioRef(
  ref: AudioRef,
  drillPath: string | null,
  exists: (path: string) => Promise<boolean>,
): Promise<AudioResolveResult> {
  for (const candidate of audioCandidates(ref, drillPath)) {
    if (await exists(candidate)) return { status: "found", path: candidate };
  }
  return { status: "missing", ref };
}
