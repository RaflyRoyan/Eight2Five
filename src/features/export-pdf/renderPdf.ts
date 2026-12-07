/** Render model halaman vektor -> PDF (pdf-lib). Satu-satunya tempat pdf-lib dipakai. Bukan screenshot: semua garis/teks/lingkaran vektor. */
import { PDFDocument, PDFFont, PDFPage, StandardFonts, rgb, type Color } from "pdf-lib";
import type { ExportPlan, PageModel, Primitive } from "../../core/export-data";

export class ExportCancelledError extends Error {
  constructor() {
    super("Export dibatalkan");
    this.name = "ExportCancelledError";
  }
}

export interface RenderOptions {
  title?: string;
  /** Dipanggil setelah tiap halaman: 0..1 */
  onProgress?(progress: number): void;
  isCancelled?(): boolean;
  /** Beri kesempatan UI bernapas; default setTimeout(0). */
  yieldToUi?(): Promise<void>;
}

const defaultYield = () => new Promise<void>((r) => setTimeout(r, 0));

/** Standard font pdf-lib memakai WinAnsi: ganti karakter di luar rentang aman. */
export function toWinAnsiSafe(text: string): string {
  return text
    .replace(/[–—−]/g, "-")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/…/g, "...")
    .replace(/[^ -~ -ÿ]/g, "?");
}

export function parseColor(hex: string): Color {
  let h = hex.replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const n = parseInt(h, 16);
  if (h.length !== 6 || Number.isNaN(n)) return rgb(0.27, 0.27, 0.27);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

interface Fonts {
  regular: PDFFont;
  bold: PDFFont;
}

function drawPrimitive(page: PDFPage, h: number, p: Primitive, fonts: Fonts): void {
  const flip = (y: number) => h - y;
  switch (p.kind) {
    case "line":
      page.drawLine({
        start: { x: p.x1, y: flip(p.y1) },
        end: { x: p.x2, y: flip(p.y2) },
        thickness: p.width,
        color: parseColor(p.color),
        opacity: p.opacity,
        dashArray: p.dash,
      });
      break;
    case "rect":
      page.drawRectangle({
        x: p.x,
        y: flip(p.y + p.h),
        width: p.w,
        height: p.h,
        color: p.fill ? parseColor(p.fill) : undefined,
        borderColor: p.stroke ? parseColor(p.stroke) : undefined,
        borderWidth: p.stroke ? (p.strokeWidth ?? 1) : 0,
        opacity: p.opacity,
        borderOpacity: p.opacity,
      });
      break;
    case "polygon": {
      if (p.points.length < 3) break;
      // SVG path memakai y ke bawah dari titik (0, h): sama dengan sistem koordinat model halaman.
      const d = p.points.map((q, i) => `${i === 0 ? "M" : "L"} ${q.x} ${q.y}`).join(" ") + " Z";
      page.drawSvgPath(d, {
        x: 0,
        y: h,
        color: p.fill ? parseColor(p.fill) : undefined,
        borderColor: p.stroke ? parseColor(p.stroke) : undefined,
        borderWidth: p.stroke ? (p.strokeWidth ?? 1) : 0,
        opacity: p.opacity,
        borderOpacity: p.opacity,
      });
      break;
    }
    case "circle":
      page.drawCircle({
        x: p.cx,
        y: flip(p.cy),
        size: p.r,
        color: p.fill ? parseColor(p.fill) : undefined,
        borderColor: p.stroke ? parseColor(p.stroke) : undefined,
        borderWidth: p.stroke ? (p.strokeWidth ?? 1) : 0,
        opacity: p.opacity,
        borderOpacity: p.opacity,
      });
      break;
    case "text": {
      const font = p.bold ? fonts.bold : fonts.regular;
      const text = toWinAnsiSafe(p.text);
      const w = font.widthOfTextAtSize(text, p.size);
      const x = p.align === "center" ? p.x - w / 2 : p.align === "right" ? p.x - w : p.x;
      page.drawText(text, { x, y: flip(p.y), size: p.size, font, color: parseColor(p.color), opacity: p.opacity });
      break;
    }
  }
}

export function drawPage(doc: PDFDocument, model: PageModel, fonts: Fonts): void {
  const page = doc.addPage([model.width, model.height]);
  for (const item of model.items) drawPrimitive(page, model.height, item, fonts);
}

/** Buat PDF halaman demi halaman (halaman dibangun malas), dengan yield ke UI dan pembatalan. */
export async function renderPdf(plan: ExportPlan, opts: RenderOptions = {}): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  if (opts.title) doc.setTitle(toWinAnsiSafe(opts.title));
  doc.setProducer("Drill Designer");
  doc.setCreator("Drill Designer");
  const fonts: Fonts = { regular: await doc.embedFont(StandardFonts.Helvetica), bold: await doc.embedFont(StandardFonts.HelveticaBold) };
  const yieldFn = opts.yieldToUi ?? defaultYield;
  for (let i = 0; i < plan.pageCount; i++) {
    if (opts.isCancelled?.()) throw new ExportCancelledError();
    drawPage(doc, plan.getPage(i), fonts);
    opts.onProgress?.((i + 1) / plan.pageCount);
    await yieldFn();
  }
  if (opts.isCancelled?.()) throw new ExportCancelledError();
  return doc.save();
}
