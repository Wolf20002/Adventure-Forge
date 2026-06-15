import mammoth from "mammoth";
import { ocrImage } from "./ai";

export type ExtractResult = {
  text: string;
  /** Rough number of source units (PDF pages, or 1 for other formats). */
  pages: number;
};

const IMAGE_RE = /\.(png|jpe?g|webp|gif|bmp|tiff?)$/i;
const DOC_RE = /\.(docx?|odt)$/i;
const PDF_RE = /\.pdf$/i;

function isType(contentType: string, fileName: string, kind: "pdf" | "doc" | "image"): boolean {
  const ct = (contentType || "").toLowerCase();
  const fn = (fileName || "").toLowerCase();
  if (kind === "pdf") return ct.includes("pdf") || PDF_RE.test(fn);
  if (kind === "doc")
    return (
      ct.includes("wordprocessingml") ||
      ct.includes("msword") ||
      ct.includes("officedocument") ||
      DOC_RE.test(fn)
    );
  return ct.startsWith("image/") || IMAGE_RE.test(fn);
}

/**
 * pdf-parse bundles pdf.js, whose canvas module references browser globals
 * (DOMMatrix/ImageData/Path2D) at load time. In Node these are undefined, so we
 * polyfill them from @napi-rs/canvas before pdf-parse is ever imported. The
 * import is dynamic so this runs first; both packages are externalized in
 * build.mjs so they load natively from node_modules at runtime.
 */
let pdfPolyfilled = false;
async function ensurePdfGlobals(): Promise<void> {
  if (pdfPolyfilled) return;
  const canvas = await import("@napi-rs/canvas");
  const g = globalThis as Record<string, unknown>;
  if (!g.DOMMatrix && canvas.DOMMatrix) g.DOMMatrix = canvas.DOMMatrix;
  if (!g.ImageData && canvas.ImageData) g.ImageData = canvas.ImageData;
  if (!g.Path2D && canvas.Path2D) g.Path2D = canvas.Path2D;
  pdfPolyfilled = true;
}

async function extractPdf(buffer: Buffer): Promise<ExtractResult> {
  await ensurePdfGlobals();
  const { PDFParse } = await import("pdf-parse");
  const parser = new PDFParse({ data: new Uint8Array(buffer) });
  try {
    const result = await parser.getText();
    const pages = result.total || result.pages.length || 1;
    return { text: result.text ?? "", pages };
  } finally {
    await parser.destroy().catch(() => {});
  }
}

/**
 * Turns an uploaded file buffer into raw text the AI can read. Supports PDFs
 * (embedded text), Word documents, plain-text/markdown, and scanned images
 * (via OCR/vision). Returns the extracted text plus a rough page/unit count.
 */
export async function extractText(
  buffer: Buffer,
  contentType: string,
  fileName: string,
): Promise<ExtractResult> {
  if (isType(contentType, fileName, "pdf")) {
    return extractPdf(buffer);
  }
  if (isType(contentType, fileName, "doc")) {
    const result = await mammoth.extractRawText({ buffer });
    return { text: result.value ?? "", pages: 1 };
  }
  if (isType(contentType, fileName, "image")) {
    const text = await ocrImage(buffer, contentType);
    return { text, pages: 1 };
  }
  // text/plain, text/markdown, application/json, and anything else: decode utf8.
  return { text: buffer.toString("utf8"), pages: 1 };
}
