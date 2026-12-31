import type { PDFDocumentProxy } from "pdfjs-dist";
import {
  detectExercises,
  exerciseLine,
  inkBounds,
  type Exercise,
  type ExercisePage,
} from "./exerciseDetection";
import { canvasPng, renderPageRegion } from "./pdfClip";
import { readPageLines } from "./pdfPageText";
import { pdfSourceBytes, startPdf } from "./pdfReader";
import { t } from "./i18n";

export const EXERCISE_SCAN_PAGES = 80;

// Reads the text of the first pages and finds the exercise headings. A PDF
// without any text is probably a scan.
export async function findExercises(
  document: PDFDocumentProxy,
  onProgress?: (message: string) => void,
  signal?: AbortSignal,
): Promise<{
  exercises: Exercise[];
  pages: ExercisePage[];
  scanned: boolean;
}> {
  const count = Math.min(document.numPages, EXERCISE_SCAN_PAGES);
  const pages: ExercisePage[] = [];
  for (let index = 1; index <= count; index++) {
    signal?.throwIfAborted();
    if (count > 10)
      onProgress?.(
        t("Looking for exercises · {index} / {count}", {
          index: index,
          count: count,
        }),
      );
    const { width, height, lines } = await readPageLines(document, index);
    pages.push({ width, height, lines: lines.map(exerciseLine) });
  }
  return {
    exercises: detectExercises(pages),
    pages,
    scanned: pages.every(
      (page) => !page.lines.some((line) => line.text.trim()),
    ),
  };
}

export type ExerciseImage = {
  canvas: HTMLCanvasElement;
  // Size of the cropped statement in PDF points.
  width: number;
  height: number;
};

const MAX_SCALE = 3;

// Renders every part of an exercise, trims the white margins and stacks the
// parts in one image. Parts keep a common left edge so columns line up.
export async function renderExercise(
  document: PDFDocumentProxy,
  exercise: Exercise,
  maxWidth = 2000,
  maxPixels = 16_000_000,
): Promise<ExerciseImage> {
  const pages = await Promise.all(
    exercise.parts.map((part) => document.getPage(part.pageNumber)),
  );
  try {
    const sizes = exercise.parts.map((part, index) => {
      const base = pages[index].getViewport({ scale: 1 });
      return {
        // A frame can leave out the left of its page.
        left: part.region.x * base.width,
        width: part.region.width * base.width,
        height: part.region.height * base.height,
      };
    });
    const widest = Math.max(...sizes.map((size) => size.width));
    const total = sizes.reduce((sum, size) => sum + size.height, 0);
    const scale = Math.min(
      MAX_SCALE,
      maxWidth / widest,
      Math.sqrt(maxPixels / (widest * total)),
    );
    const crops: {
      canvas: HTMLCanvasElement;
      x: number;
      top: number;
      bottom: number;
    }[] = [];
    let left = Infinity;
    let right = -Infinity;
    for (const [index, part] of exercise.parts.entries()) {
      const canvas = await renderPageRegion(pages[index], part.region, scale);
      const pixels = canvas
        .getContext("2d")!
        .getImageData(0, 0, canvas.width, canvas.height);
      const ink = inkBounds(pixels.data, canvas.width, canvas.height);
      if (!ink) {
        canvas.width = canvas.height = 0;
        continue;
      }
      const x = Math.round(sizes[index].left * scale);
      left = Math.min(left, x + ink.left);
      right = Math.max(right, x + ink.left + ink.width);
      crops.push({ canvas, x, top: ink.top, bottom: ink.top + ink.height });
    }
    if (!crops.length) throw new Error(t("This exercise looks empty."));
    const pad = Math.round(8 * scale);
    const width = right - left + pad * 2;
    const height =
      crops.reduce((sum, crop) => sum + crop.bottom - crop.top, 0) +
      pad * (crops.length + 1);
    const output = window.document.createElement("canvas");
    output.width = width;
    output.height = height;
    const context = output.getContext("2d")!;
    context.fillStyle = "#fff";
    context.fillRect(0, 0, width, height);
    let y = pad;
    for (const crop of crops) {
      const cropHeight = crop.bottom - crop.top;
      const from = Math.max(left, crop.x);
      const cropWidth = Math.min(right, crop.x + crop.canvas.width) - from;
      context.drawImage(
        crop.canvas,
        from - crop.x,
        crop.top,
        cropWidth,
        cropHeight,
        pad + from - left,
        y,
        cropWidth,
        cropHeight,
      );
      y += cropHeight + pad;
      crop.canvas.width = crop.canvas.height = 0;
    }
    return { canvas: output, width: width / scale, height: height / scale };
  } finally {
    for (const page of pages) page.cleanup();
  }
}

export async function exercisePreview(
  document: PDFDocumentProxy,
  exercise: Exercise,
) {
  const { canvas } = await renderExercise(document, exercise, 900, 3_000_000);
  try {
    return URL.createObjectURL(await canvasPng(canvas));
  } finally {
    canvas.width = canvas.height = 0;
  }
}

const sourceExercises = new Map<string, Promise<Exercise[]>>();

// Finds the exercises of a PDF stored in the book, once per file.
export function exercisesInSource(source: string) {
  let job = sourceExercises.get(source);
  if (!job) {
    job = (async () => {
      const task = await startPdf(pdfSourceBytes(source));
      try {
        return (await findExercises(await task.promise)).exercises;
      } finally {
        await task.destroy();
      }
    })().catch(() => []);
    if (sourceExercises.size >= 4)
      sourceExercises.delete(sourceExercises.keys().next().value!);
    sourceExercises.set(source, job);
  }
  return job;
}
