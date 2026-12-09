/** Parser XML kecil (tanpa DOM, jalan di Node dan WebView). Cukup untuk MusicXML dan MuseScore. */

export interface XmlNode {
  name: string;
  attrs: Record<string, string>;
  children: XmlNode[];
  /** Gabungan teks langsung (tanpa teks anak). */
  text: string;
}

const ENTITIES: Record<string, string> = { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" };

function decode(s: string): string {
  if (!s.includes("&")) return s;
  return s.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (all, e: string) => {
    if (e[0] === "#") {
      const code = e[1] === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : all;
    }
    return ENTITIES[e] ?? all;
  });
}

export function parseXml(src: string): XmlNode {
  let i = src.charCodeAt(0) === 0xfeff ? 1 : 0;
  const root: XmlNode = { name: "#root", attrs: {}, children: [], text: "" };
  const stack: XmlNode[] = [root];
  const n = src.length;
  while (i < n) {
    const lt = src.indexOf("<", i);
    const top = stack[stack.length - 1];
    if (lt < 0) {
      top.text += decode(src.slice(i));
      break;
    }
    if (lt > i) top.text += decode(src.slice(i, lt));
    if (src.startsWith("<!--", lt)) {
      const end = src.indexOf("-->", lt + 4);
      if (end < 0) throw new Error("XML rusak: komentar tidak ditutup");
      i = end + 3;
    } else if (src.startsWith("<![CDATA[", lt)) {
      const end = src.indexOf("]]>", lt + 9);
      if (end < 0) throw new Error("XML rusak: CDATA tidak ditutup");
      top.text += src.slice(lt + 9, end);
      i = end + 3;
    } else if (src.startsWith("<?", lt)) {
      const end = src.indexOf("?>", lt + 2);
      if (end < 0) throw new Error("XML rusak: instruksi tidak ditutup");
      i = end + 2;
    } else if (src.startsWith("<!", lt)) {
      // DOCTYPE, dengan kemungkinan subset internal [ ... ].
      let depth = 0;
      let j = lt + 2;
      for (; j < n; j++) {
        const ch = src[j];
        if (ch === "[") depth++;
        else if (ch === "]") depth--;
        else if (ch === ">" && depth <= 0) break;
      }
      if (j >= n) throw new Error("XML rusak: DOCTYPE tidak ditutup");
      i = j + 1;
    } else if (src[lt + 1] === "/") {
      const end = src.indexOf(">", lt);
      if (end < 0) throw new Error("XML rusak: tag penutup tidak selesai");
      const name = src.slice(lt + 2, end).trim();
      if (stack.length < 2 || stack[stack.length - 1].name !== name) throw new Error(`XML rusak: tag penutup </${name}> tidak cocok`);
      stack.pop();
      i = end + 1;
    } else {
      // tag pembuka; cari '>' di luar tanda kutip
      let j = lt + 1;
      let quote = "";
      for (; j < n; j++) {
        const ch = src[j];
        if (quote) {
          if (ch === quote) quote = "";
        } else if (ch === '"' || ch === "'") quote = ch;
        else if (ch === ">") break;
      }
      if (j >= n) throw new Error("XML rusak: tag pembuka tidak selesai");
      let body = src.slice(lt + 1, j);
      const selfClose = body.endsWith("/");
      if (selfClose) body = body.slice(0, -1);
      const m = /^([^\s/>]+)/.exec(body);
      if (!m) throw new Error("XML rusak: nama tag kosong");
      const node: XmlNode = { name: m[1], attrs: {}, children: [], text: "" };
      const attrRe = /([^\s=]+)\s*=\s*("([^"]*)"|'([^']*)')/g;
      let a: RegExpExecArray | null;
      const rest = body.slice(m[1].length);
      while ((a = attrRe.exec(rest))) node.attrs[a[1]] = decode(a[3] ?? a[4] ?? "");
      top.children.push(node);
      if (!selfClose) stack.push(node);
      i = j + 1;
    }
  }
  if (stack.length !== 1) throw new Error(`XML rusak: tag <${stack[stack.length - 1].name}> tidak ditutup`);
  const el = root.children[0];
  if (!el) throw new Error("XML kosong");
  return el;
}

export const child = (n: XmlNode | undefined, name: string): XmlNode | undefined => n?.children.find((c) => c.name === name);
export const childrenOf = (n: XmlNode | undefined, name: string): XmlNode[] => n?.children.filter((c) => c.name === name) ?? [];
export const childText = (n: XmlNode | undefined, name: string): string | undefined => {
  const c = child(n, name);
  return c ? c.text.trim() : undefined;
};
/** Seluruh teks di bawah node, termasuk anak (mis. <text><b>A</b></text>). */
export function deepText(n: XmlNode): string {
  return (n.text + n.children.map(deepText).join("")).trim();
}
