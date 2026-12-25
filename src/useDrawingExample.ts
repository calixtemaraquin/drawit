import { useCallback } from "react";
import { IText, Line, Rect } from "fabric";
import { blankPage } from "./project";
import type { DrawingSession } from "./useDrawingSession";
import type { DrawingTools } from "./useDrawingTools";
import type { DrawingPages } from "./useDrawingPages";
import type { DrawingHistory } from "./useDrawingHistory";
import type { DrawingView } from "./useDrawingView";
import { t } from "./i18n";

export function useDrawingExample({
  canvas,
  busy,
  nextPageNumber,
  pagesRef,
  setPages,
  switchPage,
  activeRef,
  configure,
  commit,
  fit,
  notify,
}: DrawingSession &
  DrawingTools &
  DrawingPages &
  DrawingHistory &
  DrawingView) {
  const createExample = useCallback(async () => {
    if (busy.current) return;
    const page = blankPage(nextPageNumber.current++);
    page.name = t("Drawit sample sheet");
    pagesRef.current = [...pagesRef.current, page];
    setPages(pagesRef.current);
    await switchPage(page.id);
    const c = canvas.current;
    if (!c || activeRef.current !== page.id) return;
    const text = (
      value: string,
      x: number,
      y: number,
      size: number,
      fill = "#26324b",
      font = "system-ui",
    ) =>
      new IText(value, {
        left: x,
        top: y,
        fontSize: size,
        fill,
        fontFamily: font,
      });
    c.add(text(t("Notes for a field sketch"), 75, 65, 37, "#26324b"));
    c.add(
      text(
        t("A sample of pencil, text, shapes, and tables."),
        77,
        120,
        17,
        "#778299",
      ),
    );
    c.add(
      new Line([77, 163, 315, 161], {
        stroke: "#4264e8",
        strokeWidth: 4,
        strokeLineCap: "round",
      }),
    );
    const tableStyle = { stroke: "#a4b0c5", strokeWidth: 1.5 };
    c.add(
      new Rect({
        left: 75,
        top: 211,
        width: 850,
        height: 61,
        fill: "#eef2ff",
        strokeWidth: 0,
      }),
    );
    for (let row = 0; row <= 4; row++)
      c.add(new Line([75, 211 + row * 61, 925, 211 + row * 61], tableStyle));
    for (let col = 0; col <= 3; col++)
      c.add(
        new Line(
          [75 + (col * 850) / 3, 211, 75 + (col * 850) / 3, 455],
          tableStyle,
        ),
      );
    const cells = [
      [t("Subject"), t("Tool"), t("Note")],
      [t("Leaf rubbing"), t("Pencil"), t("Trace the edges")],
      [t("Trail map"), t("Highlighter"), t("Mark the creek crossing")],
      [t("Weather log"), t("Table"), t("Record temperature")],
    ];
    cells.forEach((row, ri) =>
      row.forEach((value, ci) =>
        c.add(
          text(
            value,
            93 + (ci * 850) / 3,
            232 + ri * 61,
            16,
            ri ? "#55617a" : "#334a98",
          ),
        ),
      ),
    );
    c.add(
      new Rect({
        left: 680,
        top: 347,
        width: 179,
        height: 20,
        fill: "#f6ce59",
        opacity: 0.35,
        strokeWidth: 0,
        angle: -1,
      }),
    );
    c.add(text(t("Try the tools"), 105, 525, 28, "#4264e8"));
    c.add(
      text(
        t(
          "Erase part of a stroke, move a shape,\nor add a note in the margin.",
        ),
        108,
        569,
        17,
        "#778299",
      ),
    );
    const note = text(t("Add a note here"), 665, 539, 25, "#b67540");
    note.angle = -5;
    c.add(note);
    c.add(
      new Line([728, 524, 749, 475], {
        stroke: "#b67540",
        strokeWidth: 2,
        strokeLineCap: "round",
      }),
    );
    c.add(
      new Line([749, 475, 734, 486], {
        stroke: "#b67540",
        strokeWidth: 2,
        strokeLineCap: "round",
      }),
    );
    c.add(
      new Line([749, 475, 751, 494], {
        stroke: "#b67540",
        strokeWidth: 2,
        strokeLineCap: "round",
      }),
    );
    configure();
    commit();
    fit();
    notify(t("Sample sheet added to your book."));
  }, [
    busy,
    nextPageNumber,
    pagesRef,
    setPages,
    switchPage,
    canvas,
    activeRef,
    configure,
    commit,
    fit,
    notify,
  ]);

  return { createExample };
}
