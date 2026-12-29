import { FabricImage } from "fabric";
import type { OpenedPdf } from "./documents";
import type { Exercise } from "./exerciseDetection";
import { exerciseName } from "./exerciseHeading";
import {
  exercisePlacement,
  exerciseSheetName,
  type ExerciseLayout,
} from "./exerciseLayout";
import { blankPage, type DrawingPage } from "./project";

type Statement = {
  object: FabricImage;
  // In PDF points.
  size: { width: number; height: number };
};

// Cuts exercises out of their PDF, each one as a picture that keeps its words.
export async function exerciseStatements(
  pdf: OpenedPdf,
  exercises: Exercise[],
  onProgress?: (index: number) => void,
): Promise<Statement[]> {
  const { renderExercise } = await import("./pdfExercises");
  const statements: Statement[] = [];
  for (const [index, exercise] of exercises.entries()) {
    onProgress?.(index);
    const { canvas, width, height } = await renderExercise(
      pdf.document,
      exercise,
    );
    const source = canvas.toDataURL("image/png");
    canvas.width = canvas.height = 0;
    const object = await FabricImage.fromURL(source);
    object.set({ label: exercise.title, statement: exercise.text });
    statements.push({ object, size: { width, height } });
  }
  return statements;
}

// A new sheet with a statement on it and room for the answer.
export function exerciseSheet(
  { object, size }: Statement,
  layout: Exclude<ExerciseLayout, "current">,
  number: number,
  filename: string,
): DrawingPage {
  const sheet = blankPage(
    number,
    layout === "below" ? "portrait" : "landscape",
  );
  const { left, top, scale } = exercisePlacement(layout, size, sheet);
  object.set({ left, top, id: crypto.randomUUID() });
  object.scale((scale * size.width) / object.width);
  return {
    ...sheet,
    name: exerciseSheetName(filename, exerciseName(object.label ?? "")),
    json: { objects: [object.toObject()] },
  };
}
