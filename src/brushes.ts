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
  private previewedPoints = 0;

  constructor(canvas: Canvas) {
    super(canvas);
  }

  onMouseDown(pointer: Point, { e }: TEvent) {
    if (!this.canvas._isMainEvent(e)) return;
    this.cancel();
    this.drawing = true;
    this.pen = "pointerType" in e && e.pointerType === "pen";
    this.points = [this.point(pointer, e)];
    this.previewedPoints = 0;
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
    if (!this.erasing) this._render();
    this.drawing = false;
    this.canvas.clearContext(this.canvas.contextTop);
    if (this.erasing) {
      const changed = this.erase(
        strokePath(this.points, this.width, 0, this.pen, true, true),
      );
      if (changed) {
        this.canvas.requestRenderAll();
        this.onComplete();
      }
    } else {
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
        object.label = "Line straightened";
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
        object.label = "Rectangle straightened";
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
          recognized.kind === "line"
            ? "Line straightened"
            : "Rectangle straightened",
        );
      this.canvas.requestRenderAll();
      this.onComplete();
    }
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
      Math.hypot(p.x - last.x, p.y - last.y) * this.canvas.getZoom() >=
        (this.erasing ? 1 : 0.5)
    )
      this.points.push(this.point(p, e));
  }

  _render() {
    if (!this.points.length) return;
    if (this.erasing) {
      this.previewEraser();
      return;
    }
    const path = strokePath(
      this.points,
      this.width,
      this.erasing ? 0 : this.smoothing,
      this.pen,
      !this.drawing,
      this.erasing || this.marker,
    );
    const ctx = this.canvas.contextTop;
    this.canvas.clearContext(ctx);
    this._saveAndTransform(ctx);
    ctx.globalAlpha = this.marker ? 0.3 : 1;
    ctx.fillStyle = this.color;
    ctx.fill(new Path2D(path));
    ctx.restore();
  }

  private previewEraser() {
    const ctx = this.canvas.contextTop;
    const start = Math.max(0, this.previewedPoints - 1);
    const points = this.points.slice(start);
    if (!points.length) return;
    this._saveAndTransform(ctx);
    ctx.strokeStyle = "#89aef0";
    ctx.fillStyle = "#89aef0";
    ctx.globalAlpha = 0.18;
    ctx.lineWidth = this.width;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (this.previewedPoints === 0) {
      ctx.beginPath();
      ctx.arc(points[0].x, points[0].y, this.width / 2, 0, Math.PI * 2);
      ctx.fill();
    }
    if (points.length > 1) {
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i++)
        ctx.lineTo(points[i].x, points[i].y);
      ctx.stroke();
    }
    ctx.restore();
    this.previewedPoints = this.points.length;
  }

  private erase(data: string): boolean {
    const path = new Path(data, { strokeWidth: 0 });
    const bounds = path.getBoundingRect();
    let changed = false;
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
      const previous = object.clipPath;
      if (previous && (!(previous instanceof Path) || !previous.inverted))
        continue;
      const localPath = util.transformPath(
        path.path,
        util.invertTransform(object.calcTransformMatrix()),
        new Point(0, 0),
      );
      object.set(
        "clipPath",
        new Path(
          [...(previous instanceof Path ? previous.path : []), ...localPath],
          {
            inverted: true,
            fill: "#000000",
            strokeWidth: 0,
          },
        ),
      );
      changed = true;
    }
    return changed;
  }

  cancel() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.drawing = false;
    this.previewedPoints = 0;
    this.canvas.clearContext(this.canvas.contextTop);
  }
}
