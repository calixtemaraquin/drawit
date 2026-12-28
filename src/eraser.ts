import {
  classRegistry,
  Group,
  Path,
  Point,
  util,
  type Canvas,
  type FabricObject,
} from "fabric";

export type EraserMode = "partial" | "whole";
type Bounds = ReturnType<Path["getBoundingRect"]>;

class EraserPath extends Path {
  static override customProperties = ["softEraser"];
  declare softEraser?: boolean;

  override _render(ctx: CanvasRenderingContext2D) {
    if (!this.softEraser) {
      super._render(ctx);
      return;
    }
    const { a, b, c, d } = ctx.getTransform();
    const radius = Math.max(
      0.65,
      Math.min(4, 1.4 * Math.sqrt(Math.hypot(a, b) * Math.hypot(c, d))),
    );
    ctx.save();
    if (typeof ctx.filter === "string") ctx.filter = `blur(${radius}px)`;
    else {
      ctx.shadowBlur = radius * 2;
      ctx.shadowColor = "rgba(0, 0, 0, 0.7)";
    }
    super._render(ctx);
    ctx.restore();
  }
}
classRegistry.setClass(EraserPath);

function overlap(a: Bounds, b: Bounds): Bounds | undefined {
  const left = Math.max(a.left, b.left);
  const top = Math.max(a.top, b.top);
  const width = Math.min(a.left + a.width, b.left + b.width) - left;
  const height = Math.min(a.top + a.height, b.top + b.height) - top;
  return width >= 0 && height >= 0 ? { left, top, width, height } : undefined;
}

function hitsObject(
  scratch: HTMLCanvasElement,
  object: FabricObject,
  sweep: Path2D,
  bounds: Bounds,
) {
  const padding = 1;
  const scale = Math.min(
    1,
    512 / (2 * padding + Math.max(bounds.width, bounds.height)),
  );
  scratch.width = Math.ceil((bounds.width + 2 * padding) * scale);
  scratch.height = Math.ceil((bounds.height + 2 * padding) * scale);
  const ctx = scratch.getContext("2d", { willReadFrequently: true })!;
  ctx.setTransform(
    scale,
    0,
    0,
    scale,
    (padding - bounds.left) * scale,
    (padding - bounds.top) * scale,
  );
  object.render(ctx);
  ctx.globalCompositeOperation = "destination-in";
  ctx.fill(sweep);
  const { data } = ctx.getImageData(0, 0, scratch.width, scratch.height);
  for (let i = 3; i < data.length; i += 4) if (data[i] > 3) return true;
  return false;
}

function maskObject(object: FabricObject, path: Path) {
  const previous = object.clipPath;
  if (previous && (!(previous instanceof Path) || !previous.inverted))
    return false;
  const localPath = util.transformPath(
    path.path,
    util.invertTransform(object.calcTransformMatrix()),
    new Point(0, 0),
  );
  const mask = new EraserPath(
    [...(previous instanceof Path ? previous.path : []), ...localPath],
    { inverted: true, fill: "#000000", strokeWidth: 0 },
  );
  mask.softEraser = true;
  object.set("clipPath", mask);
  return true;
}

function erasableObjects(objects: FabricObject[]): FabricObject[] {
  return objects.flatMap((object) =>
    !object.visible || object.locked
      ? []
      : object instanceof Group && object.userGroup
        ? erasableObjects(object.getObjects())
        : [object],
  );
}

export function eraseGesture(canvas: Canvas, data: string, mode: EraserMode) {
  const path = new Path(data, { strokeWidth: 0 });
  const bounds = path.getBoundingRect();
  const objects =
    mode === "partial"
      ? erasableObjects(canvas.getObjects())
      : canvas.getObjects().filter((object) => !object.locked);
  const candidates = objects.flatMap((object) => {
    if (!object.visible) return [];
    const region = overlap(bounds, object.getBoundingRect());
    return region ? [{ object, region }] : [];
  });
  if (mode === "whole") {
    if (!candidates.length) return false;
    const scratch = canvas.upperCanvasEl.ownerDocument.createElement("canvas");
    const sweep = new Path2D(data);
    const removed = candidates
      .filter(({ object, region }) =>
        hitsObject(scratch, object, sweep, region),
      )
      .map(({ object }) => object);
    if (removed.length) canvas.remove(...removed);
    return removed.length > 0;
  }
  let changed = false;
  for (const { object } of candidates)
    if (maskObject(object, path)) changed = true;
  return changed;
}
