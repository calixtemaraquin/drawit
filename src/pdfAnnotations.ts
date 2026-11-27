import {
  Circle,
  Color,
  Ellipse,
  FabricImage,
  Group,
  Line,
  Path,
  Rect,
  Text,
  util,
  type FabricObject,
  type TMat2D,
} from "fabric";
import {
  BlendMode,
  rgb,
  concatTransformationMatrix,
  pushGraphicsState,
  popGraphicsState,
  setLineJoin,
  LineCapStyle,
  LineJoinStyle,
  type PDFPage,
  type PDFDocument,
  type PDFImage,
} from "pdf-lib";
import { PDF_TEXT_HIGHLIGHT } from "./pdfHighlights";
import { vectorClip } from "./pdfClipping";
import { drawPdfNote } from "./pdfNotes";
import { sheetBounds } from "./sheetBounds";
import { paperBackground } from "./documents";
import type { DrawingPage } from "./project";
import { drawTextLines, prepareText, type PdfFonts } from "./pdfText";

type Bounds = ReturnType<typeof sheetBounds>;
type Layer = { transform: TMat2D; grouped: boolean; opacity: number };
type Images = Map<string, Promise<PDFImage>>;
const caps = {
  butt: LineCapStyle.Butt,
  round: LineCapStyle.Round,
  square: LineCapStyle.Projecting,
};
const joins = {
  miter: LineJoinStyle.Miter,
  round: LineJoinStyle.Round,
  bevel: LineJoinStyle.Bevel,
};

function paint(value: FabricObject["fill"]) {
  if (!value || value === "transparent") return { color: undefined, alpha: 0 };
  if (typeof value !== "string") return undefined;
  const css = new Color(value);
  if (css.isUnrecognised) return undefined;
  const [r, g, b, alpha] = css.getSource();
  return { color: alpha ? rgb(r / 255, g / 255, b / 255) : undefined, alpha };
}

function imageOnPage(
  page: PDFPage,
  image: PDFImage,
  x: number,
  y: number,
  width: number,
  height: number,
  opacity = 1,
  blendMode?: BlendMode,
) {
  page.pushOperators(
    pushGraphicsState(),
    concatTransformationMatrix(1, 0, 0, -1, x, y),
  );
  page.drawImage(image, {
    x: 0,
    y: -height,
    width,
    height,
    opacity,
    blendMode,
  });
  page.pushOperators(popGraphicsState());
}

async function drawRasterObject(
  page: PDFPage,
  object: FabricObject,
  bounds: Bounds,
  blendMode?: BlendMode,
) {
  const box = object.getBoundingRect();
  const shadow = object.shadow;
  const scale = object.getObjectScaling();
  const padding =
    3 +
    (shadow
      ? (Math.max(Math.abs(shadow.offsetX), Math.abs(shadow.offsetY)) +
          shadow.blur * 2) *
        Math.max(1, scale.x, scale.y)
      : 0);
  const left = Math.max(bounds.left, Math.floor(box.left - padding));
  const top = Math.max(bounds.top, Math.floor(box.top - padding));
  const width =
    Math.min(
      bounds.left + bounds.width,
      Math.ceil(box.left + box.width + padding),
    ) - left;
  const height =
    Math.min(
      bounds.top + bounds.height,
      Math.ceil(box.top + box.height + padding),
    ) - top;
  if (width <= 0 || height <= 0) return;
  const factor = Math.min(2, 4096 / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width * factor);
  canvas.height = Math.ceil(height * factor);
  const ctx = canvas.getContext("2d")!;
  const sx = canvas.width / width;
  const sy = canvas.height / height;
  ctx.setTransform(sx, 0, 0, sy, -left * sx, -top * sy);
  object.render(ctx);
  try {
    imageOnPage(
      page,
      await page.doc.embedPng(canvas.toDataURL("image/png")),
      left,
      top,
      width,
      height,
      1,
      blendMode,
    );
  } finally {
    canvas.width = 0;
  }
}

async function originalImage(
  page: PDFPage,
  object: FabricImage,
  images: Images,
) {
  const src = object.getSrc();
  const size = object.getOriginalSize();
  if (
    object.cropX ||
    object.cropY ||
    object.width !== size.width ||
    object.height !== size.height ||
    object.filters.some(Boolean) ||
    object.resizeFilter
  )
    return undefined;
  const png = src.startsWith("data:image/png;base64,");
  if (!png && !/^data:image\/jpe?g;base64,/i.test(src)) return undefined;
  let image = images.get(src);
  if (!image) {
    image = png ? page.doc.embedPng(src) : page.doc.embedJpg(src);
    images.set(src, image);
  }
  return image.catch(() => undefined);
}

function roundedRectangle(rx: number, ry: number, w: number, h: number) {
  const x = -w / 2,
    y = -h / 2;
  return `M ${x + rx} ${y} H ${x + w - rx} Q ${x + w} ${y} ${x + w} ${y + ry} V ${y + h - ry} Q ${x + w} ${y + h} ${x + w - rx} ${y + h} H ${x + rx} Q ${x} ${y + h} ${x} ${y + h - ry} V ${y + ry} Q ${x} ${y} ${x + rx} ${y} Z`;
}

async function drawObject(
  page: PDFPage,
  object: FabricObject,
  bounds: Bounds,
  fonts: PdfFonts,
  images: Images,
  layer: Layer,
) {
  if (!object.visible || !object.opacity) return;
  if (object.annotationKind === "note" && object.noteText) {
    drawPdfNote(page, object, layer.transform);
    return;
  }
  const clip =
    layer.grouped || object instanceof Group
      ? vectorClip(object, bounds)
      : undefined;
  if (clip) page.pushOperators(pushGraphicsState(), ...clip);
  try {
    await paintObject(page, object, bounds, fonts, images, layer, !!clip);
  } finally {
    if (clip) page.pushOperators(popGraphicsState());
  }
}

async function paintObject(
  page: PDFPage,
  object: FabricObject,
  bounds: Bounds,
  fonts: PdfFonts,
  images: Images,
  layer: Layer,
  clipped: boolean,
): Promise<void> {
  const opacity = object.opacity * layer.opacity;
  const blendMode =
    object instanceof Rect && object.label === PDF_TEXT_HIGHLIGHT
      ? BlendMode.Multiply
      : undefined;
  const simple =
    (!object.clipPath || clipped) &&
    !object.shadow &&
    !object.backgroundColor &&
    (object.globalCompositeOperation === "source-over" ||
      (blendMode && object.globalCompositeOperation === "multiply")) &&
    object.fillRule !== "evenodd" &&
    (!object.strokeUniform || !object.stroke);
  if (
    simple &&
    object instanceof Group &&
    (object.opacity === 1 || object.userGroup || layer.grouped)
  ) {
    for (const child of object.getObjects())
      await drawObject(page, child, bounds, fonts, images, {
        ...layer,
        grouped: true,
        opacity,
      });
    return;
  }
  if (!simple) return drawRasterObject(page, object, bounds, blendMode);
  const fill = paint(object.fill);
  const stroke = paint(object.stroke);
  if (!fill || !stroke) return drawRasterObject(page, object, bounds);

  const text =
    object instanceof Text ? await prepareText(page, object, fonts) : undefined;
  const image =
    object instanceof FabricImage
      ? await originalImage(page, object, images)
      : undefined;
  if (!(
    object instanceof Path ||
    object instanceof Rect ||
    object instanceof Ellipse ||
    object instanceof Circle ||
    object instanceof Line ||
    text ||
    image
  ))
    return drawRasterObject(page, object, bounds);

  const style = {
    color: fill.color,
    blendMode,
    opacity: opacity * fill.alpha,
    borderColor: object.strokeWidth ? stroke.color : undefined,
    borderOpacity: opacity * stroke.alpha,
    borderWidth: stroke.color ? object.strokeWidth : 0,
    borderDashArray: object.strokeDashArray ?? undefined,
    borderDashPhase: object.strokeDashOffset,
    borderLineCap: caps[object.strokeLineCap],
  };
  const { width, height } = object;
  page.pushOperators(
    pushGraphicsState(),
    concatTransformationMatrix(...object.calcTransformMatrix()),
    setLineJoin(joins[object.strokeLineJoin]),
  );
  if (
    object instanceof Path ||
    (object instanceof Rect && (object.rx || object.ry))
  ) {
    page.pushOperators(concatTransformationMatrix(1, 0, 0, -1, 0, 0));
    if (object instanceof Path)
      page.drawSvgPath(util.joinPath(object.path), {
        ...style,
        x: -object.pathOffset.x,
        y: object.pathOffset.y,
      });
    else {
      const rx = Math.min(width / 2, object.rx);
      const ry = Math.min(height / 2, object.ry);
      page.drawSvgPath(roundedRectangle(rx, ry, width, height), {
        ...style,
        x: 0,
        y: 0,
      });
    }
  } else if (object instanceof Rect) {
    page.drawRectangle({
      ...style,
      x: -width / 2,
      y: -height / 2,
      width,
      height,
    });
  } else if (object instanceof Ellipse || object instanceof Circle) {
    page.drawEllipse({
      ...style,
      x: 0,
      y: 0,
      xScale: width / 2,
      yScale: height / 2,
    });
  } else if (object instanceof Line) {
    const { x1, y1, x2, y2 } = object.calcLinePoints();
    if (style.borderColor && style.borderWidth)
      page.drawLine({
        start: { x: x1, y: y1 },
        end: { x: x2, y: y2 },
        color: style.borderColor,
        opacity: style.borderOpacity,
        thickness: style.borderWidth,
        dashArray: style.borderDashArray,
        dashPhase: style.borderDashPhase,
        lineCap: style.borderLineCap,
      });
  } else if (object instanceof Text && text && fill.color) {
    drawTextLines(page, object, text, fill.color, style.opacity);
  } else if (image) {
    imageOnPage(page, image, -width / 2, -height / 2, width, height, opacity);
  }
  page.pushOperators(popGraphicsState());
}

export async function drawPDFAnnotations(
  pdf: PDFDocument,
  sheet: DrawingPage,
  fonts: PdfFonts,
  images: Images,
  original?: PDFPage,
) {
  const objects = await util.enlivenObjects<FabricObject>(
    sheet.json?.objects ?? [],
  );
  try {
    const bounds = sheetBounds(sheet, objects);
    const { left, top, width, height } = bounds;
    const page = original ?? pdf.addPage([width, height]);
    if (!original && sheet.document) {
      const { src } = sheet.document;
      let image = images.get(src);
      if (!image) {
        image = src.startsWith("data:image/png")
          ? pdf.embedPng(src)
          : pdf.embedJpg(src);
        images.set(src, image);
      }
      page.drawImage(await image, { x: 0, y: 0, width, height });
    }
    const transform: TMat2D = original
      ? util.invertTransform(sheet.document!.original!.transform)
      : [1, 0, 0, -1, -left, height + top];
    page.pushOperators(
      pushGraphicsState(),
      concatTransformationMatrix(...transform),
    );
    const layer = { transform, grouped: false, opacity: 1 };
    const paper =
      original || sheet.document ? undefined : paperBackground(sheet);
    if (paper) await drawObject(page, paper, bounds, fonts, images, layer);
    for (const object of objects)
      await drawObject(page, object, bounds, fonts, images, layer);
    page.pushOperators(popGraphicsState());
  } finally {
    objects.forEach((object) => object.dispose());
  }
}
