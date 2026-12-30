import { useCallback } from "react";
import { IText, type Point } from "fabric";
import type { Coordinate } from "./annotationGeometry";
import { linkLetters, type LinkTarget } from "./textLinks";
import type { DrawingAnnotations } from "./useDrawingAnnotations";
import type { DrawingSession } from "./useDrawingSession";
import type { DrawingTools } from "./useDrawingTools";
import { sheetFont } from "./sheetFont";

// Goes through the field that takes the keys, as if the words were typed.
function type(text: IText, value: string, over = 0) {
  const field = text.hiddenTextarea;
  if (!field) return;
  field.focus();
  const end = field.selectionStart;
  field.setRangeText(value, end - over, end, "end");
  field.dispatchEvent(new Event("input"));
  text.initDelayedCursor();
}

export function useDrawingLinks({
  canvas,
  colorRef,
  place,
}: Pick<DrawingSession, "canvas"> &
  Pick<DrawingTools, "colorRef"> &
  Pick<DrawingAnnotations, "place">) {
  // Calls `open` when an "@" starts a word of the text being typed.
  const watchLinks = useCallback(
    (open: (text: IText, at: Coordinate) => void) => {
      const c = canvas.current;
      if (!c) return;
      let before = "";
      return c.on({
        "text:editing:entered": ({ target }) => {
          before = target.text;
        },
        "text:changed": ({ target }) => {
          const field = (target as IText).hiddenTextarea;
          const typed = target.text.slice(0, field?.selectionStart);
          const known = before.startsWith(typed);
          before = target.text;
          if (!field || known || !/(^|\s)@$/.test(typed)) return;
          const { left, top } = field.getBoundingClientRect();
          open(target as IText, { x: left, y: top });
        },
      });
    },
    [canvas],
  );

  // Puts a link where the "@" was typed, or in a text of its own.
  const insertLink = useCallback(
    (link: LinkTarget, name: string, where?: IText | Coordinate) => {
      const c = canvas.current;
      if (!c) return;
      if (where instanceof IText) {
        // The space that follows is out of the link, and so is what comes next.
        type(where, `${name} `, 1);
        const end = where.selectionStart - 1;
        linkLetters(where, link, end - where.graphemeSplit(name).length, end);
        c.requestRenderAll();
        return;
      }
      const point: Coordinate | Point = where ?? c.getVpCenter();
      const text = new IText(name, {
        left: point.x,
        top: point.y,
        fontSize: 36,
        fontFamily: sheetFont(),
        fill: colorRef.current,
      });
      linkLetters(text, link, 0, text.graphemeSplit(name).length);
      place(text, true);
    },
    [canvas, colorRef, place],
  );
  return { watchLinks, insertLink, typeText: type };
}
