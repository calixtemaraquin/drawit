import type { DrawingPage } from "./project";

export function hasVectorAnnotations(sheet: DrawingPage) {
  return (
    sheet.json?.objects.some(
      (object: { annotationKind?: string; userGroup?: boolean }) =>
        !!(object.annotationKind || object.userGroup),
    ) ?? false
  );
}
