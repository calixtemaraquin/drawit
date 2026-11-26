import type { PDFPageProxy } from "pdfjs-dist";
import { t } from "./i18n";
export type ClipPoint = { x: number; y: number };
export type ClipRegion = ClipPoint & { width: number; height: number };
export type PdfClipSource = { sheetId: string; region: ClipRegion };

export function clipRegion(start: ClipPoint, end: ClipPoint): ClipRegion {
  return {
    x: Math.min(start.x, end.x),
    y: Math.min(start.y, end.y),
    width: Math.abs(end.x - start.x),
    height: Math.abs(end.y - start.y),
  };
}

export async function cropPdfImage(
  image: HTMLImageElement,
  region: ClipRegion,
): Promise<Blob> {
  const width = region.width * image.naturalWidth;
  const height = region.height * image.naturalHeight;
  const scale = Math.min(1, 1800 / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error(t("Could not prepare the clip."));
  context.drawImage(
    image,
    region.x * image.naturalWidth,
    region.y * image.naturalHeight,
    width,
    height,
    0,
    0,
    canvas.width,
    canvas.height,
  );
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error(t("Could not prepare the clip.")));
    });
  });
}

const CLIP_MAX_EDGE = 2400;
const CLIP_MAX_SCALE = 4;

// Renders the region again from the original PDF, so small text and formulas
// stay sharp. The region is relative to the page as it is displayed.
// Draws one region of a page on a white canvas at the given scale.
export async function renderPageRegion(
  page: PDFPageProxy,
  region: ClipRegion,
  scale: number,
) {
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({
    scale,
    offsetX: -region.x * base.width * scale,
    offsetY: -region.y * base.height * scale,
  });
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(region.width * base.width * scale));
  canvas.height = Math.max(1, Math.round(region.height * base.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error(t("Could not prepare the clip."));
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: context, viewport }).promise;
  return canvas;
}

export function canvasPng(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) =>
      blob
        ? resolve(blob)
        : reject(new Error(t("Could not prepare the clip."))),
    ),
  );
}

export async function renderPdfRegion(
  source: string,
  pageNumber: number,
  region: ClipRegion,
): Promise<Blob> {
  const { pdfSourceBytes, startPdf } = await import("./pdfReader");
  const task = await startPdf(pdfSourceBytes(source));
  let canvas: HTMLCanvasElement | undefined;
  try {
    const page = await (await task.promise).getPage(pageNumber);
    const base = page.getViewport({ scale: 1 });
    const scale = Math.min(
      CLIP_MAX_SCALE,
      CLIP_MAX_EDGE /
        Math.max(region.width * base.width, region.height * base.height),
    );
    canvas = await renderPageRegion(page, region, scale);
    return await canvasPng(canvas);
  } finally {
    if (canvas) canvas.width = canvas.height = 0;
    await task.destroy();
  }
}

// Shrinks a region to its inked area, measured on the page preview, and keeps
// a small margin.
export function trimRegion(
  image: HTMLImageElement,
  region: ClipRegion,
  inkBounds: (
    data: Uint8ClampedArray,
    width: number,
    height: number,
  ) => { left: number; top: number; width: number; height: number } | null,
): ClipRegion {
  const width = image.naturalWidth;
  const height = image.naturalHeight;
  const left = Math.round(region.x * width);
  const top = Math.round(region.y * height);
  const cropWidth = Math.max(1, Math.round(region.width * width));
  const cropHeight = Math.max(1, Math.round(region.height * height));
  const canvas = document.createElement("canvas");
  canvas.width = cropWidth;
  canvas.height = cropHeight;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return region;
  context.drawImage(
    image,
    left,
    top,
    cropWidth,
    cropHeight,
    0,
    0,
    cropWidth,
    cropHeight,
  );
  const ink = inkBounds(
    context.getImageData(0, 0, cropWidth, cropHeight).data,
    cropWidth,
    cropHeight,
  );
  canvas.width = canvas.height = 0;
  if (!ink) return region;
  const pad = Math.round(width * 0.012);
  const x = Math.max(0, left + ink.left - pad);
  const y = Math.max(0, top + ink.top - pad);
  const right = Math.min(width, left + ink.left + ink.width + pad);
  const bottom = Math.min(height, top + ink.top + ink.height + pad);
  return {
    x: x / width,
    y: y / height,
    width: (right - x) / width,
    height: (bottom - y) / height,
  };
}
