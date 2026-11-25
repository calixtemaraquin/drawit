import { StaticCanvas } from "fabric";
import { loadPage } from "./documents";
import type { DrawingPage } from "./project";
import { sheetBounds } from "./sheetBounds";

export async function sheetScene(page: DrawingPage, signal: AbortSignal) {
  const canvas = new StaticCanvas(undefined, {
    width: 1,
    height: 1,
    enableRetinaScaling: false,
    renderOnAddRemove: false,
  });
  try {
    await loadPage(canvas, page, page.json, signal);
    signal.throwIfAborted();
    const bounds = sheetBounds(page, canvas.getObjects());
    canvas.backgroundColor ||= "#fff";
    function resize(width: number, height: number) {
      const scale = Math.min(width / bounds.width, height / bounds.height);
      canvas.setDimensions({ width, height }, { backstoreOnly: true });
      canvas.setDimensions(
        { width: "100%", height: "100%" },
        { cssOnly: true },
      );
      canvas.setViewportTransform([
        scale,
        0,
        0,
        scale,
        (width - bounds.width * scale) / 2 - bounds.left * scale,
        (height - bounds.height * scale) / 2 - bounds.top * scale,
      ]);
    }
    return { canvas, bounds, resize };
  } catch (error) {
    await canvas.dispose();
    throw error;
  }
}
