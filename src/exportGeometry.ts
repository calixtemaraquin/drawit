import { t } from "./i18n";
export type ExportBounds = {
  left: number;
  top: number;
  width: number;
  height: number;
};
export type PngScale = 1 | 2 | 3;
export type ImageFormat = "png" | "svg";

export const MAX_IMAGE_EDGE = 8192;
export const MAX_IMAGE_PIXELS = 16_777_216;
export const MAX_EXPORT_MARGIN = 128;

export function exportMargin(value: number) {
  return Number.isFinite(value)
    ? Math.max(0, Math.min(MAX_EXPORT_MARGIN, Math.round(value)))
    : 0;
}

export function selectionBounds(
  boxes: ExportBounds[],
  padding: number,
): ExportBounds {
  if (!boxes.length)
    throw new Error(t("Select at least one visible object to export."));
  const margin = exportMargin(padding);
  const left = Math.floor(Math.min(...boxes.map((box) => box.left)) - margin);
  const top = Math.floor(Math.min(...boxes.map((box) => box.top)) - margin);
  const right = Math.ceil(
    Math.max(...boxes.map((box) => box.left + box.width)) + margin,
  );
  const bottom = Math.ceil(
    Math.max(...boxes.map((box) => box.top + box.height)) + margin,
  );
  return {
    left,
    top,
    width: Math.max(1, right - left),
    height: Math.max(1, bottom - top),
  };
}

export function pngResolution(
  { width, height }: ExportBounds,
  scale: PngScale,
) {
  const output = {
    width: Math.ceil(width * scale),
    height: Math.ceil(height * scale),
  };
  if (
    !Number.isFinite(output.width) ||
    !Number.isFinite(output.height) ||
    output.width > MAX_IMAGE_EDGE ||
    output.height > MAX_IMAGE_EDGE ||
    output.width * output.height > MAX_IMAGE_PIXELS
  )
    throw new Error(
      t(
        "This PNG exceeds the canvas limit (8,192 px per side or 16.8 megapixels). Choose a lower resolution or export a smaller selection.",
      ),
    );
  return output;
}
