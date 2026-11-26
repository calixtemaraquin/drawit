import type { PDFDocumentLoadingTask, PDFDocumentProxy } from "pdfjs-dist";
import type { TextContent } from "pdfjs-dist/types/src/display/api";
import type { PageViewport } from "pdfjs-dist/types/src/display/display_utils";
import { textLines, type PdfTextLine } from "./pdfTextGeometry";
import { pdfSourceBytes, startPdf } from "./pdfReader";
import type { DrawingPage } from "./project";

export type PdfTextRun = {
  text: string;
  fontFamily: string;
  font: string;
  rtl: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
  angle: number;
  end: boolean;
};

type PdfTextSheet = Pick<DrawingPage, "document" | "width" | "height">;

export type PdfPageText = {
  content: TextContent;
  viewport: PageViewport;
  scaleX: number;
  scaleY: number;
  runs: PdfTextRun[];
  lines: PdfTextLine[];
};

async function extractRuns(
  content: TextContent,
  viewport: PageViewport,
): Promise<PdfTextRun[]> {
  const { Util } = await import("pdfjs-dist");
  const unit = Math.hypot(...viewport.transform.slice(0, 2));
  return content.items.flatMap((item) => {
    if (!("str" in item)) return [];
    const style = content.styles[item.fontName];
    const matrix = Util.transform(viewport.transform, item.transform);
    const angle =
      Math.atan2(matrix[1], matrix[0]) + (style.vertical ? Math.PI / 2 : 0);
    const height = Math.hypot(matrix[2], matrix[3]);
    const ascent = height * (style.ascent ?? 1 + (style.descent ?? -0.2));
    return [
      {
        text: item.str,
        fontFamily: style.fontFamily,
        font: item.fontName,
        rtl: item.dir === "rtl",
        x: matrix[4] + ascent * Math.sin(angle),
        y: matrix[5] - ascent * Math.cos(angle),
        width: unit * (style.vertical ? item.height : item.width),
        height,
        angle,
        end: item.hasEOL,
      },
    ];
  });
}

// Reads the text lines of one page, in the coordinates of the page as it is
// displayed at scale 1.
export async function readPageLines(document: PDFDocumentProxy, index: number) {
  const page = await document.getPage(index);
  const viewport = page.getViewport({ scale: 1 });
  try {
    const content = await page.getTextContent();
    const runs = await extractRuns(content, viewport);
    return {
      width: viewport.width,
      height: viewport.height,
      lines: textLines(runs),
    };
  } finally {
    page.cleanup();
  }
}

function openSource(source: string) {
  return startPdf(pdfSourceBytes(source));
}

export class PdfTextCache {
  private sources = new Map<
    string,
    {
      task: Promise<PDFDocumentLoadingTask>;
      pages: Map<
        number,
        Promise<Omit<PdfPageText, "scaleX" | "scaleY"> | undefined>
      >;
    }
  >();

  async get(sheet: PdfTextSheet): Promise<PdfPageText | undefined> {
    const { original, pageNumber } = sheet.document ?? {};
    if (!original || !pageNumber) return;
    let source = this.sources.get(original.src);
    if (!source) {
      source = {
        task: Promise.resolve().then(() => openSource(original.src)),
        pages: new Map(),
      };
      this.sources.set(original.src, source);
    }
    let cached = source.pages.get(pageNumber);
    if (!cached) {
      cached = this.read(source.task, pageNumber).catch(() => undefined);
      source.pages.set(pageNumber, cached);
    }
    const text = await cached;
    return (
      text && {
        ...text,
        scaleX: sheet.width / text.viewport.width,
        scaleY: sheet.height / text.viewport.height,
      }
    );
  }

  private async read(task: Promise<PDFDocumentLoadingTask>, index: number) {
    const document = await (await task).promise;
    const page = await document.getPage(index);
    const viewport = page.getViewport({ scale: 1 });
    try {
      const content = await page.getTextContent();
      const runs = await extractRuns(content, viewport);
      return { content, viewport, runs, lines: textLines(runs) };
    } finally {
      page.cleanup();
    }
  }

  clear() {
    for (const { task } of this.sources.values())
      void task.then((loading) => loading.destroy()).catch(() => {});
    this.sources.clear();
  }
}
