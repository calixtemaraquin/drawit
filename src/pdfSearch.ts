import type { PdfTextCache } from "./pdfPageText";
import {
  positionInBox,
  positionOnPage,
  type PdfTextBox,
  type PdfTextLine,
} from "./pdfTextGeometry";
import type { DrawingPage } from "./project";

export type PdfSearchHit = PdfTextBox & {
  sheet: string;
  scaleX: number;
  scaleY: number;
};

function matchBox(
  line: PdfTextLine,
  index: number,
  length: number,
  ctx: CanvasRenderingContext2D | null,
) {
  let left = line.width;
  let right = 0;
  for (const { run, start } of line.runs) {
    const from = Math.max(0, index - start);
    const to = Math.min(run.text.length, index + length - start);
    if (from >= to) continue;
    if (ctx) ctx.font = `100px ${run.fontFamily}`;
    const measure = (text: string) =>
      ctx?.measureText(text).width || text.length;
    const total = measure(run.text);
    const a = measure(run.text.slice(0, from)) / total;
    const b = measure(run.text.slice(0, to)) / total;
    const { x } = positionInBox(line, run);
    left = Math.min(left, x + (run.rtl ? 1 - b : a) * run.width);
    right = Math.max(right, x + (run.rtl ? 1 - a : b) * run.width);
  }
  return {
    ...positionOnPage(line, left, 0),
    angle: line.angle,
    height: line.height,
    width: Math.max(1, right - left),
  };
}

export async function searchPdfBook(
  sheets: DrawingPage[],
  cache: PdfTextCache,
  query: string,
  signal: AbortSignal,
) {
  const pattern = new RegExp(
    query
      .split(/\s+/)
      .map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join("\\s+"),
    "giu",
  );
  const ctx = document.createElement("canvas").getContext("2d");
  const hits: PdfSearchHit[] = [];
  for (const sheet of sheets) {
    if (signal.aborted) break;
    const pdf = await cache.get(sheet);
    if (!pdf || signal.aborted) continue;
    for (const line of pdf.lines) {
      for (const match of line.text.matchAll(pattern)) {
        hits.push({
          ...matchBox(line, match.index, match[0].length, ctx),
          sheet: sheet.id,
          scaleX: pdf.scaleX,
          scaleY: pdf.scaleY,
        });
      }
    }
  }
  return hits;
}
