import { onlyLinks } from "./textLinks";
import type { Text } from "fabric";
import {
  StandardFonts,
  type PDFFont,
  type PDFPage,
  type RGB,
  concatTransformationMatrix,
  popGraphicsState,
  pushGraphicsState,
} from "pdf-lib";

export type PdfFonts = Map<StandardFonts, Promise<PDFFont>>;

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

export async function prepareText(page: PDFPage, text: Text, fonts: PdfFonts) {
  if (
    text.direction !== "ltr" ||
    // A link leads nowhere in a PDF: its words are printed like the others.
    !onlyLinks(text) ||
    text.underline ||
    text.overline ||
    text.linethrough ||
    text.textBackgroundColor ||
    (text.stroke && text.strokeWidth) ||
    text.path
  )
    return undefined;
  try {
    const face = standardFont(text);
    let font = fonts.get(face);
    if (!font) {
      font = page.doc.embedFont(face);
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
  text.textLines.forEach((line, i) => {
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
      page.drawText(line, {
        x: 0,
        y: 0,
        color,
        opacity,
        size: text.fontSize,
        font,
      });
      page.pushOperators(popGraphicsState());
    }
    y += height;
  });
}
