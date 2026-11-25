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
