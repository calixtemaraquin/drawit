import type { Canvas, FabricObject } from "fabric";
import { rasterSheet, withExportCanvas } from "./documents";
import {
  pngResolution,
  selectionBounds,
  type ImageFormat,
  type PngScale,
} from "./exportGeometry";
import type { DrawingPage } from "./project";
import { sheetBounds } from "./sheetBounds";
import { setSvgMasks } from "./svgMasks";
import { loadLuciole } from "./sheetFont";
import { dataUrl } from "./storageAssets";
import { t } from "./i18n";

export type ImageOptions = {
  scale: PngScale;
  transparent: boolean;
  margin: number;
};

export function selectedSheet(canvas: Canvas, page: DrawingPage): DrawingPage {
  const selection = new Set(
    canvas
      .getActiveObjects()
      .filter((object) => object.visible)
      .map((object) => object.id),
  );
  const objects = (page.json?.objects ?? []).filter(
    (object: { id?: string }) => object.id && selection.has(object.id),
  );
  return { ...page, document: undefined, json: { objects } };
}

function imageBlob(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob
          ? resolve(blob)
          : reject(new Error(t("Could not encode the PNG."))),
      "image/png",
    ),
  );
}

export async function exportSheetImage(
  page: DrawingPage,
  format: ImageFormat,
  options: ImageOptions,
  selection = false,
) {
  return withExportCanvas(page, async (canvas) => {
    const objects = canvas.getObjects();
    const bounds = selection
      ? selectionBounds(
          objects
            .filter((object) => object.visible)
            .map((object: FabricObject) => object.getBoundingRect()),
          options.margin,
        )
      : sheetBounds(page, objects);

    if (format === "png") {
      const size = pngResolution(bounds, options.scale);
      const transparent = options.transparent && !page.document;
      const output = rasterSheet(
        canvas,
        bounds,
        size,
        options.scale,
        transparent,
      );
      try {
        return await imageBlob(output);
      } finally {
        output.width = 0;
      }
    }

    canvas.backgroundColor = "";
    const svg = canvas.toSVG({
      suppressPreamble: true,
      width: String(bounds.width),
      height: String(bounds.height),
      viewBox: {
        x: bounds.left,
        y: bounds.top,
        width: bounds.width,
        height: bounds.height,
      },
    });
    const document = new DOMParser().parseFromString(svg, "image/svg+xml");
    if (document.documentElement.localName !== "svg")
      throw new Error(t("Could not create a valid SVG."));
    setSvgMasks(document, objects);
    // Hardly anyone has Luciole: it travels with the image.
    const luciole =
      svg.includes('font-family="Luciole') && (await loadLuciole());
    if (luciole) {
      const style = document.createElementNS(
        document.documentElement.namespaceURI,
        "style",
      );
      const source = await dataUrl(new Blob([luciole], { type: "font/ttf" }));
      style.textContent = `@font-face { font-family: Luciole; src: url(${source}); }`;
      document.documentElement.prepend(style);
    }
    if (!selection) {
      const background = document.createElementNS(
        document.documentElement.namespaceURI,
        "rect",
      );
      background.setAttribute("x", String(bounds.left));
      background.setAttribute("y", String(bounds.top));
      background.setAttribute("width", String(bounds.width));
      background.setAttribute("height", String(bounds.height));
      background.setAttribute("fill", "#fff");
      document.documentElement.insertBefore(
        background,
        document.documentElement.firstChild,
      );
    }
    return new Blob([new XMLSerializer().serializeToString(document)], {
      type: "image/svg+xml",
    });
  });
}
