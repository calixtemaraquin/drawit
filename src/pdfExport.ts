import { PDFDocument, type PDFImage, type PDFPage, type PDFRef } from "pdf-lib";
import type { DrawingPage } from "./project";
import { hasVectorAnnotations } from "./pdfMode";
import { drawPDFAnnotations } from "./pdfAnnotations";
import { restorePDFLinks } from "./pdfLinks";
import type { PdfFonts } from "./pdfText";
import { t } from "./i18n";

type RenderPage = (page: DrawingPage) => Promise<HTMLCanvasElement>;

async function originals(pdf: PDFDocument, sheets: DrawingPage[]) {
  const groups = new Map<string, { sheet: number; index: number }[]>();
  sheets.forEach(({ document }, sheet) => {
    if (!document?.original) return;
    const src = document.original.src;
    if (!groups.has(src)) groups.set(src, []);
    groups.get(src)!.push({ sheet, index: document.pageNumber - 1 });
  });
  const pages = new Map<number, PDFPage>();
  for (const [src, entries] of groups) {
    let original: PDFDocument;
    try {
      original = await PDFDocument.load(src, { updateMetadata: false });
    } catch {
      continue;
    }
    const count = original.getPageCount();
    const included = entries.filter(({ index }) => index >= 0 && index < count);
    const copied = await pdf.copyPages(
      original,
      included.map(({ index }) => index),
    );
    const references = new Map<string, PDFRef>();
    included.forEach(({ index }, i) => {
      const key = original.getPage(index).ref.toString();
      if (!references.has(key)) references.set(key, copied[i].ref);
    });
    included.forEach(({ index, sheet }, i) => {
      restorePDFLinks(original, original.getPage(index), copied[i], references);
      pages.set(sheet, copied[i]);
    });
  }
  return pages;
}

async function appendRasterSheet(
  pdf: PDFDocument,
  sheet: DrawingPage,
  renderPage: RenderPage,
) {
  const rendered = await renderPage(sheet);
  try {
    const png = await pdf.embedPng(rendered.toDataURL("image/png"));
    const page = pdf.addPage(
      sheet.document
        ? [sheet.width, sheet.height]
        : [rendered.width / 2, rendered.height / 2],
    );
    page.drawImage(png, {
      x: 0,
      y: 0,
      width: page.getWidth(),
      height: page.getHeight(),
    });
  } finally {
    rendered.width = 0;
  }
}

export async function exportBookPDF(
  pages: DrawingPage[],
  onProgress: (message: string) => void,
  renderPage: RenderPage,
) {
  const pdf = await PDFDocument.create();
  const copied = await originals(pdf, pages);
  const fonts: PdfFonts = new Map();
  const images = new Map<string, Promise<PDFImage>>();
  for (let index = 0; index < pages.length; index++) {
    onProgress(
      t("Exporting book · {value} / {length}", {
        value: index + 1,
        length: pages.length,
      }),
    );
    const sheet = pages[index];
    const vector = copied.get(index);
    if (vector || hasVectorAnnotations(sheet)) {
      if (vector) pdf.addPage(vector);
      await drawPDFAnnotations(pdf, sheet, fonts, images, vector);
      continue;
    }
    await appendRasterSheet(pdf, sheet, renderPage);
  }
  return pdf.save();
}
