import {
  PDFDocument,
  PDFName,
  PDFString,
  StandardFonts,
  degrees,
  rgb,
} from "pdf-lib";

export async function pdfFixture(count = 3, extraText = false) {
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
  if (extraText) {
    pages[0].drawText("Second line", { font, x: 62, y: 212, size: 16 });
    pages[0].drawText("Right column", { font, x: 285, y: 241, size: 16 });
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

// A two-page worksheet: a title, three exercises (the second one runs onto
// page 2), a drawn figure and a footer repeated on every page.
export async function exerciseFixture() {
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const [first, second] = [pdf.addPage([595, 842]), pdf.addPage([595, 842])];
  const text = (page, value, y, size = 10, font = regular) =>
    page.drawText(value, { x: 56, y, size, font, color: rgb(0.1, 0.1, 0.1) });
  const body = (page, y, count) => {
    for (let i = 0; i < count; i++)
      text(
        page,
        `Line ${i + 1}: compute the value and justify each step.`,
        y - i * 14,
      );
  };
  text(first, "Course 1 - Worksheet", 780, 18, bold);
  text(first, "Exercice 1 (4 points)", 720, 14, bold);
  body(first, 700, 4);
  text(first, "Exercice 2 (6 points)", 330, 14, bold);
  body(first, 310, 12);
  body(second, 790, 3);
  text(second, "Exercice 3 (10 points)", 620, 14, bold);
  body(second, 600, 2);
  second.drawRectangle({
    x: 120,
    y: 420,
    width: 220,
    height: 120,
    borderColor: rgb(0.2, 0.3, 0.6),
    borderWidth: 3,
  });
  for (const [index, page] of [first, second].entries())
    text(page, `Course 1 | Page ${index + 1}`, 30, 8);
  return pdf.save();
}

// Homework as most teachers type it: bold numbers, plain statements.
export async function numberedFixture() {
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.TimesRoman);
  const bold = await pdf.embedFont(StandardFonts.TimesRomanBold);
  const page = pdf.addPage([595, 842]);
  page.drawText("Homework 3", { x: 56, y: 780, size: 12, font: regular });
  [
    "Solve the equation and check the result.",
    "3x + 2 = 8",
    "Sketch the curve on [-2, 4].",
  ].forEach((statement, index) => {
    const y = 700 - index * 180;
    page.drawText(`${index + 1}.`, { x: 56, y, size: 12, font: bold });
    page.drawText(statement, { x: 70, y, size: 12, font: regular });
  });
  return pdf.save();
}
