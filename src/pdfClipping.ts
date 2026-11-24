import { Path, util, type FabricObject } from "fabric";
import {
  appendBezierCurve,
  clipEvenOdd,
  closePath,
  endPath,
  lineTo,
  moveTo,
  rectangle,
  type PDFOperator,
} from "pdf-lib";

type Bounds = { left: number; top: number; width: number; height: number };

export function knockoutPaths(path: Path["path"], bounds: Bounds) {
  const operators: PDFOperator[] = [];
  let x = 0;
  let y = 0;
  let open = false;
  const cut = () => operators.push(clipEvenOdd(), endPath());
  for (const command of path) {
    switch (command[0]) {
      case "M":
        if (open) cut();
        [, x, y] = command;
        operators.push(
          rectangle(bounds.left, bounds.top, bounds.width, bounds.height),
          moveTo(x, y),
        );
        open = true;
        break;
      case "L":
        [, x, y] = command;
        operators.push(lineTo(x, y));
        break;
      case "Q": {
        const [, cx, cy, nx, ny] = command;
        operators.push(
          appendBezierCurve(
            x + ((cx - x) * 2) / 3,
            y + ((cy - y) * 2) / 3,
            nx + ((cx - nx) * 2) / 3,
            ny + ((cy - ny) * 2) / 3,
            nx,
            ny,
          ),
        );
        x = nx;
        y = ny;
        break;
      }
      case "C": {
        const [, ax, ay, bx, by, nx, ny] = command;
        operators.push(appendBezierCurve(ax, ay, bx, by, nx, ny));
        x = nx;
        y = ny;
        break;
      }
      case "Z":
        operators.push(closePath());
        break;
    }
  }
  if (open) cut();
  return operators;
}

export function vectorClip(object: FabricObject, bounds: Bounds) {
  const mask = object.clipPath;
  if (!(mask instanceof Path) || !mask.inverted || mask.absolutePositioned)
    return;
  const transform = util.multiplyTransformMatrices(
    object.calcTransformMatrix(),
    mask.calcTransformMatrix(),
  );
  return knockoutPaths(
    util.transformPath(mask.path, transform, mask.pathOffset),
    bounds,
  );
}
