import type { DrawingPage } from "./project";

export function hasVectorAnnotations(sheet: DrawingPage) {
  return (
    sheet.json?.objects.some(
      (object: {
        annotationKind?: string;
        userGroup?: boolean;
        latex?: string;
        solid?: object;
      }) =>
        !!(
          object.annotationKind ||
          object.userGroup ||
          object.latex ||
          object.solid
        ),
    ) ?? false
  );
}
