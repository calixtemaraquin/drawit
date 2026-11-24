import { Rect, util } from "fabric";
import type { PdfPageText } from "./pdfPageText";
import {
  positionInBox,
  positionOnPage,
  type PdfTextBox,
} from "./pdfTextGeometry";

export const PDF_TEXT_HIGHLIGHT = "PDF text highlight";

function crosses(
  line: PdfTextBox,
  points: { x: number; y: number }[],
  radius: number,
) {
  const local = points.map((point) => positionInBox(line, point));
  return local.some((end, index) => {
    const start = local[Math.max(0, index - 1)];
    let enter = 0;
    let exit = 1;
    for (const axis of ["x", "y"] as const) {
      const size = axis === "x" ? line.width : line.height;
      const delta = end[axis] - start[axis];
      if (!delta) {
        if (start[axis] < -radius || start[axis] > size + radius) return false;
        continue;
      }
      const near = (-radius - start[axis]) / delta;
      const far = (size + radius - start[axis]) / delta;
      enter = Math.max(enter, Math.min(near, far));
      exit = Math.min(exit, Math.max(near, far));
      if (enter > exit) return false;
    }
    return true;
  });
}

export function pdfHighlights(
  pdf: PdfPageText,
  points: { x: number; y: number }[],
  strokeWidth: number,
  color: string,
) {
  const { scaleX, scaleY } = pdf;
  const local = points.map(({ x, y }) => ({ x: x / scaleX, y: y / scaleY }));
  const radius = strokeWidth / (2 * Math.max(scaleX, scaleY));
  return pdf.lines
    .filter((line) => crosses(line, local, radius))
    .map((line) => {
      const padding = Math.min(2, line.height * 0.12);
      const start = positionOnPage(line, -padding, -padding);
      const rect = new Rect({
        left: start.x,
        top: start.y,
        originX: "left",
        originY: "top",
        angle: (line.angle * 180) / Math.PI,
        width: line.width + padding * 2,
        height: line.height + padding * 2,
        rx: padding,
        ry: padding,
        fill: color,
        strokeWidth: 0,
        opacity: 0.3,
        globalCompositeOperation: "multiply",
        selectable: false,
        label: PDF_TEXT_HIGHLIGHT,
      });
      if (scaleX !== 1 || scaleY !== 1)
        util.addTransformToObject(rect, [scaleX, 0, 0, scaleY, 0, 0]);
      return rect;
    });
}
