import { IText, Path, Point, type FabricObject } from "fabric";
import { openPdf } from "./documents";
import { equationObject } from "./equations";
import { exerciseSheet, exerciseStatements } from "./exerciseSheets";
import { t } from "./i18n";
import { isMobile } from "./mobileLayout";
import { findExercises } from "./pdfExercises";
import type { Project } from "./project";
import { DEFAULT_CURVE, figureGroup } from "./solidObjects";
import { strokePath } from "./strokes";
import { DEFAULT_HIGHLIGHTER_COLOR } from "./useDrawingTools";

const INK = "#26324b";

async function problemSet() {
  const { PDFDocument, StandardFonts } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.TimesRoman);
  const bold = await pdf.embedFont(StandardFonts.TimesRomanBold);
  const page = pdf.addPage([595, 842]);
  page.drawText(t("Exercise 1 (4 points)"), {
    x: 56,
    y: 760,
    size: 14,
    font: bold,
  });
  [
    t("Let f be the function defined by f(x) = x² - 2x - 3."),
    t("a)  Solve f(x) = 0."),
    t("b)  Find the minimum of f."),
    t("c)  Sketch the curve of f on [-2, 4]."),
  ].forEach((line, index) =>
    page.drawText(line, {
      x: index ? 70 : 56,
      y: 735 - index * 21,
      size: 12,
      font: regular,
    }),
  );
  return new File(
    [(await pdf.save()) as BlobPart],
    `${t("Problem set 4")}.pdf`,
  );
}

// What newcomers can try: an exercise cut out of a PDF, as theirs will be,
// with two answers out of three. Returned as a Drawit file to import.
export async function sampleBook(): Promise<File> {
  const pdf = await openPdf(await problemSet());
  const layout = isMobile() ? "below" : "beside";
  const sheet = await (async () => {
    try {
      const { exercises } = await findExercises(pdf.document);
      const [statement] = await exerciseStatements(pdf, exercises.slice(0, 1));
      return exerciseSheet(statement, layout, 1, pdf.file.name);
    } finally {
      await pdf.destroy();
    }
  })();
  // On a phone, the sheet shows about 750 of its 1000 units.
  const at =
    layout === "below"
      ? { x: 77, answer: 500, size: 28, hint: 620, curve: [440, 860] }
      : { x: 68, answer: 540, size: 40, hint: 700, curve: [1230, 330] };

  const solutions = `x = 3 \\text{ ${t("or")} } x = -1`;
  const [answer, end] = await Promise.all([
    equationObject(`f(x) = (x-3)(x+1) = 0 \\iff ${solutions}`, INK, at.size),
    equationObject(solutions, INK, at.size),
  ]);
  answer.set({ left: at.x, top: at.answer });
  // The highlighter goes over the end of the line, whatever its language.
  const right = at.x + answer.getScaledWidth();
  const y = at.answer + answer.getScaledHeight() / 2;
  const highlight = new Path(
    strokePath(
      [right - end.getScaledWidth(), right].map((x) => ({
        x,
        y,
        pressure: 0.5,
      })),
      at.size * 1.15,
      0,
      true,
      true,
      true,
    ),
    { fill: DEFAULT_HIGHLIGHTER_COLOR, strokeWidth: 0, opacity: 0.3 },
  );
  highlight.label = t("Highlighter stroke");
  const curve = figureGroup(
    {
      ...DEFAULT_CURVE,
      formula: "x^2 - 2*x - 3",
      window: { xMin: -2, xMax: 4, yMin: -5, yMax: 5 },
    },
    INK,
  );
  curve.setPositionByOrigin(
    new Point(at.curve[0], at.curve[1]),
    "center",
    "center",
  );
  const hint = new IText(
    t("Your turn: answer b) by hand,\nor with an equation from the + button."),
    {
      left: at.x,
      top: at.hint,
      fontSize: 24,
      fontFamily: "system-ui",
      fill: "#4264e8",
    },
  );
  const answers: FabricObject[] = [highlight, answer, curve, hint];
  for (const object of answers) object.id = crypto.randomUUID();
  const book: Project = {
    version: 1,
    mode: "paper",
    name: t("📐 Calculus, set 4"),
    activePage: sheet.id,
    pages: [
      {
        ...sheet,
        json: {
          objects: [
            ...sheet.json!.objects,
            ...answers.map((object) => object.toObject()),
          ],
        },
      },
    ],
    deletedPages: [],
    nextPageNumber: 2,
  };
  return new File([JSON.stringify(book)], "sample.drawit.json");
}
