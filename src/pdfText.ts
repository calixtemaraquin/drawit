import { Color, type FabricObject, type Text } from "fabric";
import {
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFPage,
  type RGB,
  concatTransformationMatrix,
  popGraphicsState,
  pushGraphicsState,
} from "pdf-lib";
import { loadLuciole, LUCIOLE } from "./sheetFont";
import { embedTrueType } from "./trueType";

export function paint(value?: FabricObject["fill"]) {
  if (!value || value === "transparent") return { color: undefined, alpha: 0 };
  if (typeof value !== "string") return undefined;
  const css = new Color(value);
  if (css.isUnrecognised) return undefined;
  const [r, g, b, alpha] = css.getSource();
  return { color: alpha ? rgb(r / 255, g / 255, b / 255) : undefined, alpha };
}

export type PdfFonts = Map<string, Promise<PDFFont>>;

function standardFont(text: Text) {
  const family = text.fontFamily.toLowerCase();
  const bold = text.fontWeight === "bold" || Number(text.fontWeight) >= 600;
  const italic = text.fontStyle === "italic" || text.fontStyle === "oblique";
  const variants = /times|georgia|(^|[ ,])serif/.test(family)
    ? [
        StandardFonts.TimesRoman,
        StandardFonts.TimesRomanBold,
        StandardFonts.TimesRomanItalic,
        StandardFonts.TimesRomanBoldItalic,
      ]
    : /mono|courier/.test(family)
      ? [
          StandardFonts.Courier,
          StandardFonts.CourierBold,
          StandardFonts.CourierOblique,
          StandardFonts.CourierBoldOblique,
        ]
      : [
          StandardFonts.Helvetica,
          StandardFonts.HelveticaBold,
          StandardFonts.HelveticaOblique,
          StandardFonts.HelveticaBoldOblique,
        ];
  return variants[Number(bold) + 2 * Number(italic)];
}

// A link leads nowhere in a PDF: its words are printed like the others.
const ownFill = (text: Text, line: number, index: number) => {
  const style = text._getStyleDeclaration(line, index);
  return "link" in style ? undefined : style.fill;
};

// Whether nothing but the colour changes along the text.
const onlyColours = ({ styles }: Text) =>
  Object.values(styles ?? {}).every((line) =>
    Object.values(line).every(
      (style) =>
        "link" in style ||
        Object.entries(style).every(
          ([name, value]) => name === "fill" && typeof value === "string",
        ),
    ),
  );

// The pieces of a line, one after the other, each in one colour.
function colouredRuns(text: Text, line: number) {
  const runs: { words: string; fill: ReturnType<typeof ownFill> }[] = [];
  text._textLines[line].forEach((letter, index) => {
    const fill = ownFill(text, line, index);
    const last = runs.at(-1);
    if (last && last.fill === fill) last.words += letter;
    else runs.push({ words: letter, fill });
  });
  return runs;
}

export async function prepareText(page: PDFPage, text: Text, fonts: PdfFonts) {
  if (
    text.direction !== "ltr" ||
    !onlyColours(text) ||
    text.underline ||
    text.overline ||
    text.linethrough ||
    text.textBackgroundColor ||
    (text.stroke && text.strokeWidth) ||
    text.path
  )
    return undefined;
  try {
    const luciole = text.fontFamily === LUCIOLE && (await loadLuciole());
    const face = luciole ? LUCIOLE : standardFont(text);
    let font = fonts.get(face);
    if (!font) {
      font = luciole
        ? embedTrueType(page.doc, luciole)
        : page.doc.embedFont(face);
      fonts.set(face, font);
    }
    const embedded = await font;
    const widths = text.textLines.map((line) => {
      embedded.encodeText(line);
      return embedded.widthOfTextAtSize(line, text.fontSize);
    });
    return { embedded, widths };
  } catch {
    return undefined;
  }
}

export function drawTextLines(
  page: PDFPage,
  text: Text,
  prepared: NonNullable<Awaited<ReturnType<typeof prepareText>>>,
  color: RGB,
  opacity: number,
) {
  let y = text._getTopOffset();
  const { embedded: font, widths } = prepared;
  text.textLines.forEach((_, i) => {
    const height = text.getHeightOfLine(i);
    const width = widths[i];
    if (width > 0) {
      const baseline =
        y + (height / text.lineHeight) * (1 - text._fontSizeFraction);
      const x = text._getLeftOffset() + text._getLineLeftOffset(i);
      page.pushOperators(
        pushGraphicsState(),
        concatTransformationMatrix(
          text.getLineWidth(i) / width,
          0,
          0,
          -1,
          x,
          baseline,
        ),
      );
      let along = 0;
      for (const { words, fill } of colouredRuns(text, i)) {
        page.drawText(words, {
          x: along,
          y: 0,
          color: paint(fill)?.color ?? color,
          opacity,
          size: text.fontSize,
          font,
        });
        along += font.widthOfTextAtSize(words, text.fontSize);
      }
      page.pushOperators(popGraphicsState());
    }
    y += height;
  });
}
