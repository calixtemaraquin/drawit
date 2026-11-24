import { Point, type FabricObject, type TMat2D } from "fabric";
import { PDFHexString, type PDFPage } from "pdf-lib";

export function drawPdfNote(
  page: PDFPage,
  note: FabricObject,
  transform: TMat2D,
) {
  const points = note
    .getCoords()
    .map(({ x, y }) => new Point(x, y).transform(transform));
  const xs = points.map(({ x }) => x);
  const ys = points.map(({ y }) => y);
  const context = page.doc.context;
  const annotation = context.obj({
    Type: "Annot",
    Subtype: "Text",
    Rect: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
    Contents: PDFHexString.fromText(note.noteText ?? ""),
    T: PDFHexString.fromText("Drawit"),
    Name: "Comment",
    C: [1, 0.82, 0.39],
    Open: false,
    F: 4,
    P: page.ref,
  });
  page.node.addAnnot(context.register(annotation));
}
