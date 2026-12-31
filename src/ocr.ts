import type { PDFDocumentProxy } from "pdfjs-dist";
import workerUrl from "tesseract.js/dist/worker.min.js?url";
import coreUrl from "tesseract.js-core/tesseract-core-simd-lstm.wasm.js?url";
import {
  detectExercises,
  type Exercise,
  type ExercisePage,
} from "./exerciseDetection";
import { t } from "./i18n";

export const OCR_MAX_PAGES = 20;

const absolute = (url: string) => new URL(url, document.baseURI).href;

// The French model reads printed English as well: checked on tilted, noisy pages.
const LANGUAGE = "fra";
const languagePath = () =>
  absolute(
    import.meta.env.DEV
      ? "/node_modules/@tesseract.js-data/fra/4.0.0_best_int"
      : "ocr",
  );

// Renders the first pages, reads them with Tesseract and finds the exercise
// headings in the recognized lines. Every file comes from Drawit itself.
export async function recognizeExercises(
  document: PDFDocumentProxy,
  onProgress: (message: string) => void,
  signal?: AbortSignal,
): Promise<{ exercises: Exercise[]; pages: ExercisePage[] }> {
  const { createWorker, OEM } = await import("tesseract.js");
  onProgress(t("Loading text recognition…"));
  const worker = await createWorker(LANGUAGE, OEM.LSTM_ONLY, {
    workerPath: absolute(workerUrl),
    corePath: absolute(coreUrl),
    langPath: languagePath(),
    gzip: true,
  });
  const count = Math.min(document.numPages, OCR_MAX_PAGES);
  const pages: ExercisePage[] = [];
  const canvas = window.document.createElement("canvas");
  try {
    for (let index = 1; index <= count; index++) {
      signal?.throwIfAborted();
      onProgress(t("Reading page {index} of {count}…", { index, count }));
      const page = await document.getPage(index);
      const base = page.getViewport({ scale: 1 });
      // About 200 dpi on an A4 page: enough for Tesseract, quick to read.
      const scale = Math.min(3, 1800 / Math.max(base.width, base.height));
      const viewport = page.getViewport({ scale });
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const context = canvas.getContext("2d")!;
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: context, viewport }).promise;
      page.cleanup();
      const { data } = await worker.recognize(canvas, {}, { blocks: true });
      const lines = (data.blocks ?? []).flatMap((block) =>
        block.paragraphs.flatMap((paragraph) => paragraph.lines),
      );
      pages.push({
        width: base.width,
        height: base.height,
        lines: lines
          .filter((line) => line.text.trim() && line.confidence > 40)
          .map((line) => ({
            text: line.text.replace(/\s+/g, " ").trim(),
            x: line.bbox.x0 / scale,
            y: line.bbox.y0 / scale,
            width: (line.bbox.x1 - line.bbox.x0) / scale,
            height: (line.bbox.y1 - line.bbox.y0) / scale,
          })),
      });
    }
  } finally {
    canvas.width = canvas.height = 0;
    await worker.terminate();
  }
  return { exercises: detectExercises(pages), pages };
}
