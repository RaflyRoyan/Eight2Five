/** Pembaca ZIP minimal (store + deflate) untuk .mscz dan .mxl. Tanpa dependensi; inflate lewat DecompressionStream. */

export interface ZipEntry {
  name: string;
  method: number;
  compressedSize: number;
  size: number;
  localOffset: number;
}

const dv = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength);

export function listZip(bytes: Uint8Array): ZipEntry[] {
  const v = dv(bytes);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 65535); i--) {
    if (v.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("Bukan berkas ZIP yang valid");
  const total = v.getUint16(eocd + 10, true);
  let p = v.getUint32(eocd + 16, true);
  if (total === 0xffff || p === 0xffffffff) throw new Error("ZIP64 tidak didukung");
  const out: ZipEntry[] = [];
  const dec = new TextDecoder();
  for (let k = 0; k < total; k++) {
    if (p + 46 > bytes.length || v.getUint32(p, true) !== 0x02014b50) throw new Error("Direktori ZIP rusak");
    const nameLen = v.getUint16(p + 28, true);
    const extraLen = v.getUint16(p + 30, true);
    const commentLen = v.getUint16(p + 32, true);
    out.push({
      name: dec.decode(bytes.subarray(p + 46, p + 46 + nameLen)),
      method: v.getUint16(p + 10, true),
      compressedSize: v.getUint32(p + 20, true),
      size: v.getUint32(p + 24, true),
      localOffset: v.getUint32(p + 42, true),
    });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return out;
}

export async function inflate(data: Uint8Array, format: "deflate-raw" | "deflate"): Promise<Uint8Array> {
  const ds = new DecompressionStream(format);
  const stream = new Blob([new Uint8Array(data)]).stream().pipeThrough(ds);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function extractZipEntry(bytes: Uint8Array, e: ZipEntry): Promise<Uint8Array> {
  const v = dv(bytes);
  if (e.localOffset + 30 > bytes.length || v.getUint32(e.localOffset, true) !== 0x04034b50) throw new Error("Entri ZIP rusak");
  const start = e.localOffset + 30 + v.getUint16(e.localOffset + 26, true) + v.getUint16(e.localOffset + 28, true);
  const raw = bytes.subarray(start, start + e.compressedSize);
  if (e.method === 0) return raw;
  if (e.method === 8) return inflate(raw, "deflate-raw");
  throw new Error(`Metode kompresi ZIP ${e.method} tidak didukung`);
}
