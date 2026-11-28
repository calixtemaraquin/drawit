import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Point } from "fabric";
import type { StudioDrawing } from "./studioControls";
import {
  fittedCellText,
  TABLE_CELL_FONT,
  TABLE_CELL_LIMIT,
} from "./tableCells";
import { t } from "./i18n";

export function TableCellEditor({
  editor,
  view,
  finish,
}: {
  editor: NonNullable<StudioDrawing["tableCellEditor"]>;
  view: StudioDrawing["view"];
  finish: StudioDrawing["editTableCell"];
}) {
  const [draft, setDraft] = useState(editor.value);
  const input = useRef<HTMLTextAreaElement>(null);
  const finished = useRef(false);
  const { box, target, row, column, color } = editor;
  const fill = typeof color === "string" ? color : "#26324b";
  const text = useMemo(
    () => fittedCellText(draft, box, fill),
    [draft, box, fill],
  );
  const matrix = target.table.calcTransformMatrix();
  const origin = new Point(box.x, box.y).transform(matrix);
  const transform = [
    ...matrix.slice(0, 4).map((value) => value * view.zoom),
    origin.x * view.zoom + view.x,
    origin.y * view.zoom + view.y,
  ];
  useLayoutEffect(() => {
    input.current?.focus({ preventScroll: true });
    input.current?.select();
  }, []);

  function done(value?: string, step = 0) {
    if (finished.current) return;
    finished.current = true;
    finish(target, value, step);
  }

  const saveBeforeLeaving = useEffectEvent(() => {
    if (input.current) done(input.current.value);
  });
  useEffect(() => {
    const hidden = () => {
      if (document.visibilityState === "hidden") saveBeforeLeaving();
    };
    // Commit the current input before the persistence hook flushes the book.
    document.addEventListener("visibilitychange", hidden, true);
    window.addEventListener("pagehide", saveBeforeLeaving, true);
    return () => {
      document.removeEventListener("visibilitychange", hidden, true);
      window.removeEventListener("pagehide", saveBeforeLeaving, true);
    };
  }, []);

  return (
    <textarea
      ref={input}
      className="table-cell-editor"
      aria-label={t("Row {row}, column {column}", { row, column })}
      aria-description={t(
        "Enter saves, Escape cancels, and Tab moves to the next cell.",
      )}
      enterKeyHint="done"
      maxLength={TABLE_CELL_LIMIT}
      value={draft}
      style={{
        transform: `matrix(${transform.join(",")})`,
        width: box.width,
        height: box.height,
        padding: `${box.padY}px ${box.padX}px`,
        color: fill,
        fontFamily: TABLE_CELL_FONT,
        fontSize: text.fontSize * text.scaleX,
        lineHeight: `${text.getHeightOfLine(0) * text.scaleY}px`,
      }}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={(event) => done(event.currentTarget.value)}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing) return;
        const value = event.currentTarget.value;
        if (event.key === "Escape") done();
        else if (event.key === "Tab") done(value, event.shiftKey ? -1 : 1);
        else if (event.key === "Enter" && !event.shiftKey) done(value);
        else return;
        event.preventDefault();
      }}
    />
  );
}
