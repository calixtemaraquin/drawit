import type { FabricObject } from "fabric";
import type { DrawingPage } from "./project";

export function sheetBounds(page: DrawingPage, objects: FabricObject[]) {
  const bounds = page.document
    ? []
    : objects
        .filter((object) => object.visible)
        .map((object) => object.getBoundingRect());
  const left = Math.floor(Math.min(0, ...bounds.map((box) => box.left - 8)));
  const top = Math.floor(Math.min(0, ...bounds.map((box) => box.top - 8)));
  const width = Math.ceil(
    Math.max(page.width, ...bounds.map((box) => box.left + box.width + 8)) -
      left,
  );
  const height = Math.ceil(
    Math.max(page.height, ...bounds.map((box) => box.top + box.height + 8)) -
      top,
  );
  return { left, top, width, height };
}
