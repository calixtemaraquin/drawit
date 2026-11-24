import type { PdfTextRun } from "./pdfPageText";

export type PdfTextBox = Pick<
  PdfTextRun,
  "x" | "y" | "width" | "height" | "angle"
>;
export type PdfTextLine = PdfTextBox & {
  text: string;
  runs: { run: PdfTextRun; start: number }[];
};

export function positionInBox(
  box: PdfTextBox,
  point: { x: number; y: number },
) {
  const c = Math.cos(box.angle);
  const s = Math.sin(box.angle);
  const x = point.x - box.x;
  const y = point.y - box.y;
  return { x: x * c + y * s, y: -x * s + y * c };
}

export function positionOnPage(box: PdfTextBox, x: number, y: number) {
  const c = Math.cos(box.angle);
  const s = Math.sin(box.angle);
  return { x: box.x + x * c - y * s, y: box.y + x * s + y * c };
}

export function textLines(runs: PdfTextRun[]) {
  const lines: PdfTextLine[] = [];
  let line: PdfTextLine | undefined;
  for (const run of runs) {
    if (
      run.width > 0 &&
      run.height > 0 &&
      (run.text.trim() || (line && run.text))
    ) {
      const offset = line && positionInBox(line, run);
      if (
        line &&
        offset &&
        Math.abs(Math.sin((line.angle - run.angle) / 2)) < 0.01 &&
        Math.abs(offset.y) <= Math.max(line.height, run.height) * 0.42 &&
        offset.x >= -run.width - line.height * 0.5 &&
        offset.x <= line.width + line.height * 0.5
      ) {
        const left = Math.min(0, offset.x);
        const top = Math.min(0, offset.y);
        const separator =
          offset.x - line.width > line.height * 0.12 &&
          !/^\s/.test(run.text) &&
          !/\s$/.test(line.text)
            ? " "
            : "";
        line.runs.push({ run, start: line.text.length + separator.length });
        Object.assign(line, positionOnPage(line, left, top), {
          width: Math.max(line.width, offset.x + run.width) - left,
          height: Math.max(line.height, offset.y + run.height) - top,
          text: line.text + separator + run.text,
        });
      } else {
        line = {
          x: run.x,
          y: run.y,
          angle: run.angle,
          width: run.width,
          height: run.height,
          text: run.text,
          runs: [{ run, start: 0 }],
        };
        lines.push(line);
      }
    }
    if (run.end) line = undefined;
  }
  return lines;
}
