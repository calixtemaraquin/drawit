import type { DrawingPage } from "./project";

export function hasVectorAnnotations(sheet: DrawingPage) {
  return (
    sheet.json?.objects.some(
      (object: { annotationKind?: string }) => !!object.annotationKind,
    ) ?? false
  );
}
