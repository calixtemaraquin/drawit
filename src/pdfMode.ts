import type { DrawingPage } from "./project";
import { LUCIOLE } from "./sheetFont";

type SavedObject = {
  annotationKind?: string;
  userGroup?: boolean;
  latex?: string;
  solid?: object;
  code?: object;
  fontFamily?: string;
  objects?: SavedObject[];
};

export function hasVectorAnnotations(sheet: DrawingPage) {
  return (
    sheet.json?.objects.some(
      (object: SavedObject) =>
        !!(
          object.annotationKind ||
          object.userGroup ||
          object.latex ||
          object.solid ||
          object.code ||
          // The PDF carries this font, so its text looks the same as text.
          object.fontFamily === LUCIOLE ||
          object.objects?.some(({ fontFamily }) => fontFamily === LUCIOLE)
        ),
    ) ?? false
  );
}
