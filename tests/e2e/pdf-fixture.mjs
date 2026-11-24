import {
  PDFDocument,
  PDFName,
  PDFString,
  StandardFonts,
  degrees,
  rgb,
} from "pdf-lib";

export async function pdfFixture(count = 3) {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const pages = Array.from({ length: count }, () => pdf.addPage([460, 340]));
  for (const [i, page] of pages.entries()) {
    page.drawText(`Original page ${i + 1}`, { font, x: 62, y: 241, size: 16 });
    page.drawRectangle({
      x: 65,
      y: 200,
      width: 250,
      height: 25,
      color: rgb(0.91, 0.94, 0.96),
    });
  }
  if (count === 3) {
    pages[1].setCropBox(20, 30, 390, 280);
    pages[1].setRotation(degrees(90));
    pages[1].node.set(PDFName.of("UserUnit"), pdf.context.obj(2));
    pages[2].setSize(22000, 12000);
    const external = pdf.context.register(
      pdf.context.obj({
        Type: "Annot",
        Subtype: "Link",
        Rect: [60, 238, 200, 260],
        Border: [0, 0, 0],
        A: {
          S: "URI",
          URI: PDFString.of("https://example.test/source"),
        },
      }),
    );
    const internal = pdf.context.register(
      pdf.context.obj({
        Type: "Annot",
        Subtype: "Link",
        Rect: [60, 195, 200, 221],
        Border: [0, 0, 0],
        Dest: [pages[1].ref, "Fit"],
      }),
    );
    pages[0].node.set(
      PDFName.of("Annots"),
      pdf.context.obj([external, internal]),
    );
  }
  return pdf.save();
}
