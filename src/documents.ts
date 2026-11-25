import {
  FabricImage,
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
import { dataUrl } from "./storageAssets";

async function documentBackground(page: DrawingPage, signal?: AbortSignal) {
  if (!page.document) return undefined;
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

export async function readPdf(
  file: File,
  onProgress: (message: string) => void,
): Promise<DrawingPage[]> {
  if (file.size > 30 * 1024 * 1024)
    throw new Error("Choose a PDF under 30 MB.");
  const source = await dataUrl(file.slice(0, file.size, "application/pdf"));
  const task = await startPdf(new Uint8Array(await file.arrayBuffer()));
  try {
    const document = await task.promise;
    if (document.numPages > 30)
      throw new Error(
        "This PDF has more than 30 pages. Import a shorter excerpt.",
      );
    const pages: DrawingPage[] = [];
    for (let index = 1; index <= document.numPages; index++) {
      onProgress(`Preparing PDF · ${index} / ${document.numPages}`);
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
  } catch (error) {
    if (error instanceof Error && error.name === "PasswordException")
      throw new Error(
        "This PDF is password protected. Import an unlocked copy.",
      );
    throw error;
  } finally {
    await task.destroy();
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
