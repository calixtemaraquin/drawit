import {
  BaseBrush,
  FabricObject,
  Line,
  Path,
  Point,
  Rect,
  util,
  type Canvas,
  type TEvent,
  type TSimplePathData,
} from "fabric";
import { recognizeShape, strokePath, type InkPoint } from "./strokes";

export class InkBrush extends BaseBrush {
  smoothing = 0.3;
  assist = false;
  marker = false;
  erasing = false;
  onComplete: () => void = () => {};
  onRecognized: (label: string) => void = () => {};
  private points: InkPoint[] = [];
  private pen = false;
  private frame = 0;
  private drawing = false;
  private masks = new Map<FabricObject, TSimplePathData>();

  constructor(canvas: Canvas) {
    super(canvas);
  }

  onMouseDown(pointer: Point, { e }: TEvent) {
    if (!this.canvas._isMainEvent(e)) return;
    this.cancel();
    this.drawing = true;
    this.pen = "pointerType" in e && e.pointerType === "pen";
    this.points = [this.point(pointer, e)];
    this.masks.clear();
    this._render();
  }

  onMouseMove(pointer: Point, { e }: TEvent) {
    if (!this.drawing || !this.canvas._isMainEvent(e)) return;
    const events =
      "getCoalescedEvents" in e ? (e as PointerEvent).getCoalescedEvents() : [];
    if (events.length > 1) {
      for (const sample of events)
        this.append(this.canvas.getScenePoint(sample), sample);
    } else this.append(pointer, e);
    if (!this.frame)
      this.frame = requestAnimationFrame(() => {
        this.frame = 0;
        this._render();
      });
  }

  onMouseUp({ e }: TEvent) {
    if (!this.canvas._isMainEvent(e)) return true;
    if (!this.drawing) return false;
    this.append(this.canvas.getScenePoint(e), e);
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this._render();
    this.drawing = false;
    this.canvas.clearContext(this.canvas.contextTop);
    if (!this.erasing) {
      const recognized =
        this.assist && !this.marker
          ? recognizeShape(this.points, this.canvas.getZoom())
          : null;
      const style = {
        stroke: this.color,
        strokeWidth: this.width,
        fill: "transparent",
        strokeLineCap: "round" as const,
        strokeLineJoin: "round" as const,
      };
      let object: FabricObject;
      if (recognized?.kind === "line") {
        object = new Line(
          [
            recognized.start.x,
            recognized.start.y,
            recognized.end.x,
            recognized.end.y,
          ],
          style,
        );
        object.label = "Ligne ajustée";
      } else if (recognized?.kind === "rectangle") {
        object = new Rect({
          ...style,
          left: recognized.x,
          top: recognized.y,
          width: recognized.width,
          height: recognized.height,
          rx: 2,
          ry: 2,
        });
        object.label = "Rectangle ajusté";
      } else {
        object = new Path(
          strokePath(
            this.points,
            this.width,
            this.smoothing,
            this.pen,
            true,
            this.marker,
          ),
          {
            fill: this.color,
            strokeWidth: 0,
            opacity: this.marker ? 0.3 : 1,
            objectCaching: false,
          },
        );
        object.label = this.marker ? "Surlignage" : "Trait de crayon";
      }
      object.selectable = false;
      this.canvas.add(object);
      if (recognized)
        this.onRecognized(
          recognized.kind === "line" ? "Ligne ajustée" : "Rectangle ajusté",
        );
    }
    this.canvas.requestRenderAll();
    if (!this.erasing || this.masks.size) this.onComplete();
    this.masks.clear();
    return false;
  }

  private point(p: Point, e: TEvent["e"]): InkPoint {
    return {
      x: p.x,
      y: p.y,
      pressure:
        "pressure" in e && Number(e.pressure) > 0 ? Number(e.pressure) : 0.5,
    };
  }

  private append(p: Point, e: TEvent["e"]) {
    const last = this.points[this.points.length - 1];
    if (
      !last ||
      Math.hypot(p.x - last.x, p.y - last.y) * this.canvas.getZoom() >= 0.5
    )
      this.points.push(this.point(p, e));
  }

  _render() {
    if (!this.points.length) return;
    const path = strokePath(
      this.points,
      this.width,
      this.erasing ? 0 : this.smoothing,
      this.pen,
      !this.drawing,
      this.erasing || this.marker,
    );
    if (this.erasing) {
      this.erase(path);
      return;
    }
    const ctx = this.canvas.contextTop;
    this.canvas.clearContext(ctx);
    this._saveAndTransform(ctx);
    ctx.globalAlpha = this.marker ? 0.3 : 1;
    ctx.fillStyle = this.color;
    ctx.fill(new Path2D(path));
    ctx.restore();
  }

  private erase(data: string) {
    const path = new Path(data, { strokeWidth: 0 });
    const bounds = path.getBoundingRect();
    for (const object of this.canvas.getObjects()) {
      if (!object.visible) continue;
      const b = object.getBoundingRect();
      if (
        b.left > bounds.left + bounds.width ||
        b.left + b.width < bounds.left ||
        b.top > bounds.top + bounds.height ||
        b.top + b.height < bounds.top
      )
        continue;
      // Our inverted masks live in object coordinates, so erased areas follow
      // an object when it is moved, resized, duplicated, or exported.
      if (!this.masks.has(object)) {
        const previous = object.clipPath;
        if (previous && (!(previous instanceof Path) || !previous.inverted))
          continue;
        this.masks.set(object, previous instanceof Path ? previous.path : []);
      }
      const localPath = util.transformPath(
        path.path,
        util.invertTransform(object.calcTransformMatrix()),
        new Point(0, 0),
      );
      object.set(
        "clipPath",
        new Path([...this.masks.get(object)!, ...localPath], {
          inverted: true,
          fill: "#000000",
          strokeWidth: 0,
        }),
      );
    }
    this.canvas.requestRenderAll();
  }

  cancel() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.drawing = false;
  }
}
