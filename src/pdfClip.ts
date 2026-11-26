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
  if (!context) throw new Error("Could not prepare the clip.");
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
      else reject(new Error("Could not prepare the clip."));
    });
  });
}

const CLIP_MAX_EDGE = 2400;
const CLIP_MAX_SCALE = 4;

// Renders the region again from the original PDF, so small text and formulas
// stay sharp. The region is relative to the page as it is displayed.
export async function renderPdfRegion(
  source: string,
  pageNumber: number,
  region: ClipRegion,
): Promise<Blob> {
  const { pdfSourceBytes, startPdf } = await import("./pdfReader");
  const task = await startPdf(pdfSourceBytes(source));
  const canvas = document.createElement("canvas");
  try {
    const page = await (await task.promise).getPage(pageNumber);
    const base = page.getViewport({ scale: 1 });
    const width = region.width * base.width;
    const height = region.height * base.height;
    const scale = Math.min(
      CLIP_MAX_SCALE,
      CLIP_MAX_EDGE / Math.max(width, height),
    );
    const viewport = page.getViewport({
      scale,
      offsetX: -region.x * base.width * scale,
      offsetY: -region.y * base.height * scale,
    });
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not prepare the clip.");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: context, viewport }).promise;
    return await new Promise((resolve, reject) =>
      canvas.toBlob((blob) =>
        blob ? resolve(blob) : reject(new Error("Could not prepare the clip.")),
      ),
    );
  } finally {
    canvas.width = 0;
    canvas.height = 0;
    await task.destroy();
  }
}
