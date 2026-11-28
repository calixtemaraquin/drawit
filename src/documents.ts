import {
  FabricImage,
  Group,
  Path,
  Rect,
  StaticCanvas,
  util,
  type Canvas,
  type FabricObject,
} from "fabric";
import type { DrawingPage, PdfOriginal } from "./project";
import {
  MAX_IMAGE_EDGE,
  MAX_IMAGE_PIXELS,
  type ExportBounds,
} from "./exportGeometry";
import { sheetBounds } from "./sheetBounds";
import { startPdf } from "./pdfReader";
import { MAX_PDF_IMPORT_PAGES } from "./pdfPageRange";
import { paperStrokes } from "./paper";
import type { PDFDocumentProxy } from "pdfjs-dist";
import type { Exercise } from "./exerciseDetection";
import { dataUrl } from "./storageAssets";
import { t } from "./i18n";

// Ruled or squared paper, drawn as vector paths over the sheet area.
export function paperBackground(
  page: Pick<DrawingPage, "paper" | "width" | "height">,
) {
  const strokes = paperStrokes(page.paper, page.width, page.height);
  if (!strokes.length) return undefined;
  const area = new Rect({
    left: 0,
    top: 0,
    width: page.width,
    height: page.height,
    fill: "",
    strokeWidth: 0,
  });
  const lines = strokes
    .filter((stroke) => stroke.d)
    .map(
      (stroke) =>
        new Path(stroke.d, {
          fill: "",
          stroke: stroke.color,
          strokeWidth: stroke.width,
          strokeLineCap: stroke.dots ? "round" : "butt",
        }),
    );
  return new Group([area, ...lines], {
    left: 0,
    top: 0,
    selectable: false,
    evented: false,
  });
}

async function documentBackground(page: DrawingPage, signal?: AbortSignal) {
  if (!page.document) return paperBackground(page);
  const background = await FabricImage.fromURL(page.document.src, { signal });
  background.set({
    left: 0,
    top: 0,
    originX: "left",
    originY: "top",
    scaleX: page.width / background.width,
    scaleY: page.height / background.height,
    selectable: false,
    evented: false,
  });
  return background;
}

export async function loadPage(
  canvas: Canvas | StaticCanvas,
  page: DrawingPage,
  json = page.json,
  signal?: AbortSignal,
) {
  const background = await documentBackground(page, signal);
  const renderOnAddRemove = canvas.renderOnAddRemove;
  try {
    await canvas.loadFromJSON(json || { objects: [] }, undefined, { signal });
    canvas.backgroundImage = background;
    canvas.clipPath = undefined;
    canvas.requestRenderAll();
  } finally {
    canvas.renderOnAddRemove = renderOnAddRemove;
  }
}

export async function restorePage(canvas: Canvas, page: DrawingPage) {
  const [background, objects, decorations] = await Promise.all([
    documentBackground(page),
    util.enlivenObjects<FabricObject>(page.json?.objects ?? []),
    util.enlivenObjectEnlivables({
      backgroundColor: page.json?.background,
      overlayColor: page.json?.overlay,
      overlayImage: page.json?.overlayImage,
    }),
  ]);
  const renderOnAddRemove = canvas.renderOnAddRemove;
  canvas.renderOnAddRemove = false;
  try {
    canvas.clear();
    canvas.add(...objects);
    canvas.set(decorations);
    canvas.backgroundImage = background;
    canvas.clipPath = undefined;
  } finally {
    canvas.renderOnAddRemove = renderOnAddRemove;
  }
}

export const MAX_PDF_BYTES = 50 * 1024 * 1024;

export type OpenedPdf = {
  file: File;
  pageCount: number;
  document: PDFDocumentProxy;
  destroy: () => Promise<void>;
  exercises?: Exercise[];
  // True when no page has a text layer, as in a scan.
  scanned?: boolean;
};

export async function openPdf(file: File): Promise<OpenedPdf> {
  if (file.size > MAX_PDF_BYTES)
    throw new Error(t("Choose a PDF under 50 MB."));
  const task = await startPdf(new Uint8Array(await file.arrayBuffer()));
  let destroyed: Promise<void> | undefined;
  const destroy = () => (destroyed ??= task.destroy());
  try {
    const document = await task.promise;
    return { file, pageCount: document.numPages, document, destroy };
  } catch (error) {
    await destroy();
    if (error instanceof Error && error.name === "PasswordException")
      throw new Error(
        t("This PDF is password protected. Import an unlocked copy."),
      );
    throw error;
  }
}

function canvasBlob(canvas: HTMLCanvasElement, type: string, quality?: number) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob
          ? resolve(blob)
          : reject(new Error(t("Could not render the page."))),
      type,
      quality,
    ),
  );
}

// Renders a small JPEG of one page for the import picker.
export async function renderPdfPreview(
  pdf: OpenedPdf,
  pageNumber: number,
  maxEdge: number,
  signal?: AbortSignal,
) {
  const page = await pdf.document.getPage(pageNumber);
  const canvas = window.document.createElement("canvas");
  try {
    signal?.throwIfAborted();
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({
      scale: maxEdge / Math.max(base.width, base.height),
    });
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    const task = page.render({
      canvasContext: canvas.getContext("2d")!,
      viewport,
    });
    const cancel = () => task.cancel();
    signal?.addEventListener("abort", cancel, { once: true });
    try {
      await task.promise;
    } finally {
      signal?.removeEventListener("abort", cancel);
    }
    return await canvasBlob(canvas, "image/jpeg", 0.82);
  } finally {
    canvas.width = 0;
    canvas.height = 0;
    page.cleanup();
  }
}

// Turns the chosen pages into sheets. Each sheet keeps the whole original PDF
// so exports stay vector and clips can return to their source.
export async function pdfSheets(
  pdf: OpenedPdf,
  pageNumbers: number[],
  onProgress: (message: string) => void,
): Promise<DrawingPage[]> {
  const chosen = [...new Set(pageNumbers)].sort((a, b) => a - b);
  if (
    !chosen.length ||
    chosen.length > MAX_PDF_IMPORT_PAGES ||
    !chosen.every(
      (number) =>
        Number.isInteger(number) && number >= 1 && number <= pdf.pageCount,
    )
  )
    throw new Error(
      t("Choose between 1 and {MAX_PDF_IMPORT_PAGES} pages to import.", {
        MAX_PDF_IMPORT_PAGES: MAX_PDF_IMPORT_PAGES,
      }),
    );
  const { file, document } = pdf;
  const source = await dataUrl(file.slice(0, file.size, "application/pdf"));
  const pages: DrawingPage[] = [];
  for (const [position, index] of chosen.entries()) {
    onProgress(
      t("Preparing PDF · {value} / {length}", {
        value: position + 1,
        length: chosen.length,
      }),
    );
    const page = await document.getPage(index);
    const base = page.getViewport({ scale: 1 });
    const scale = Math.min(2, 1800 / Math.max(base.width, base.height));
    const viewport = page.getViewport({ scale });
    const canvas = window.document.createElement("canvas");
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    await page.render({ canvasContext: canvas.getContext("2d")!, viewport })
      .promise;
    pages.push({
      id: crypto.randomUUID(),
      name: `${file.name.replace(/\.pdf$/i, "")} · ${index}`,
      width: base.width,
      height: base.height,
      json: { objects: [] },
      document: {
        src: canvas.toDataURL("image/jpeg", 0.92),
        filename: file.name,
        pageNumber: index,
        original: {
          src: source,
          transform: base.transform as PdfOriginal["transform"],
        },
      },
    });
    canvas.width = 0;
    canvas.height = 0;
    page.cleanup();
  }
  return pages;
}

export async function readPdf(
  file: File,
  onProgress: (message: string) => void,
  pageNumbers?: number[],
): Promise<DrawingPage[]> {
  const pdf = await openPdf(file);
  try {
    if (!pageNumbers && pdf.pageCount > MAX_PDF_IMPORT_PAGES)
      throw new Error(
        t(
          "This PDF has more than {MAX_PDF_IMPORT_PAGES} pages. Import a shorter excerpt.",
          { MAX_PDF_IMPORT_PAGES: MAX_PDF_IMPORT_PAGES },
        ),
      );
    return await pdfSheets(
      pdf,
      pageNumbers ??
        Array.from({ length: pdf.pageCount }, (_, index) => index + 1),
      onProgress,
    );
  } finally {
    await pdf.destroy();
  }
}

export async function withExportCanvas<T>(
  page: DrawingPage,
  render: (canvas: StaticCanvas) => T | Promise<T>,
) {
  const output = new StaticCanvas(undefined, {
    width: 1,
    height: 1,
    renderOnAddRemove: false,
    enableRetinaScaling: false,
  });
  try {
    await loadPage(output, page);
    return await render(output);
  } finally {
    await output.dispose();
  }
}

export function rasterSheet(
  canvas: StaticCanvas,
  bounds: ExportBounds,
  size: { width: number; height: number },
  scale: number,
  transparent = false,
) {
  canvas.backgroundColor = transparent ? "" : "#fff";
  canvas.setViewportTransform([
    scale,
    0,
    0,
    scale,
    -bounds.left * scale,
    -bounds.top * scale,
  ]);
  return canvas.toCanvasElement(1, size);
}

export function renderPage(page: DrawingPage): Promise<HTMLCanvasElement> {
  return withExportCanvas(page, (canvas) => {
    const bounds = sheetBounds(page, canvas.getObjects());
    const { width, height } = bounds;
    const scale = Math.min(
      2,
      MAX_IMAGE_EDGE / width,
      MAX_IMAGE_EDGE / height,
      Math.sqrt(MAX_IMAGE_PIXELS / (width * height)),
    );
    return rasterSheet(
      canvas,
      bounds,
      {
        width: Math.ceil(width * scale),
        height: Math.ceil(height * scale),
      },
      scale,
    );
  });
}

export async function createPdf(
  pages: DrawingPage[],
  onProgress: (message: string) => void,
): Promise<Uint8Array> {
  const { exportBookPDF } = await import("./pdfExport");
  return exportBookPDF(pages, onProgress, renderPage);
}
