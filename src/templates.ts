import { IText, Line, type FabricObject } from "fabric";
import { createCheck } from "./annotations";
import type { DrawingPage } from "./project";
import { locale, t } from "./i18n";
import { sheetFont } from "./sheetFont";

export type Template = "exercises" | "course" | "study" | "week";
type Size = Pick<DrawingPage, "width" | "height">;

const INK = "#26324b";

function kit({ width, height }: Size) {
  // Sizes follow the short side of the sheet: 1000 on screen, 595 on A4.
  const unit = Math.min(width, height) / 1000;
  const margin = 60 * unit;
  const text = (value: string, x: number, y: number, size: number) =>
    new IText(value, {
      left: x,
      top: y,
      fontSize: size * unit,
      fontFamily: sheetFont(),
      fill: INK,
    });
  // Out of the way of the hand that selects or erases.
  const line = (x1: number, y1: number, x2: number, y2: number) =>
    new Line([x1, y1, x2, y2], {
      stroke: "#b4bccb",
      strokeWidth: 2 * unit,
      locked: true,
    });
  return { width, height, unit, margin, text, line };
}
type Kit = ReturnType<typeof kit>;

const longDate = (date: Date) =>
  new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(date);

function exercises({ width, height, unit, margin, text, line }: Kit) {
  const date = text(longDate(new Date()), 0, 72 * unit, 24);
  date.set("left", width - margin - date.width);
  const top = 150 * unit;
  const step = (height - top - margin) / 3;
  return [
    text(t("Exercise sheet"), margin, 56 * unit, 44),
    date,
    ...[1, 2, 3].flatMap((number) => {
      const y = top + (number - 1) * step;
      const title = text(
        t("Exercise {number}", { number }),
        margin + 40,
        y + 24 * unit,
        32,
      );
      const middle = title.top + title.height / 2;
      return [
        line(margin, y, width - margin, y),
        createCheck({ x: margin, y: middle - 13 }, INK, false),
        title,
      ];
    }),
  ];
}

function course({ width, height, unit, margin, text, line }: Kit) {
  const top = 150 * unit;
  const side = margin + (width - 2 * margin) * 0.28;
  const foot = height * 0.8;
  return [
    text(t("Title of the course"), margin, 56 * unit, 44),
    line(margin, top, width - margin, top),
    line(side, top, side, foot),
    line(margin, foot, width - margin, foot),
    text(t("Key points"), margin, top + 20 * unit, 26),
    text(t("Notes"), side + 24 * unit, top + 20 * unit, 26),
    text(t("Summary"), margin, foot + 20 * unit, 26),
  ];
}

function study({ width, height, unit, margin, text, line }: Kit) {
  const top = 150 * unit;
  const [x, y] = [width / 2, (top + height - margin) / 2];
  return [
    text(t("Study sheet"), margin, 56 * unit, 44),
    line(margin, top, width - margin, top),
    line(margin, y, width - margin, y),
    line(x, top, x, height - margin),
    ...[
      t("Definitions"),
      t("Formulas"),
      t("Examples"),
      t("Mistakes to avoid"),
    ].map((title, index) =>
      text(
        title,
        index % 2 ? x + 24 * unit : margin,
        (index < 2 ? top : y) + 20 * unit,
        30,
      ),
    ),
  ];
}

function week({ width, height, unit, margin, text, line }: Kit) {
  const monday = new Date();
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const weekday = new Intl.DateTimeFormat(locale, { weekday: "long" });
  const titles = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(monday);
    day.setDate(day.getDate() + index);
    const name = weekday.format(day);
    return `${name[0].toUpperCase()}${name.slice(1)} ${day.getDate()}`;
  });
  titles.push(t("To do"));
  const columns = width > height ? 4 : 2;
  const rows = 8 / columns;
  const top = 150 * unit;
  const cell = {
    width: (width - 2 * margin) / columns,
    height: (height - top - margin) / rows,
  };
  return [
    text(
      t("Week of {date}", { date: longDate(monday) }),
      margin,
      56 * unit,
      44,
    ),
    ...Array.from({ length: rows }, (_, row) => {
      const y = top + row * cell.height;
      return line(margin, y, width - margin, y);
    }),
    ...Array.from({ length: columns - 1 }, (_, column) => {
      const x = margin + (column + 1) * cell.width;
      return line(x, top, x, height - margin);
    }),
    ...titles.map((title, index) => {
      const column = index % columns;
      return text(
        title,
        margin + column * cell.width + (column ? 16 * unit : 0),
        top + Math.floor(index / columns) * cell.height + 16 * unit,
        26,
      );
    }),
  ];
}

const TEMPLATES: Record<Template, (tools: Kit) => FabricObject[]> = {
  exercises,
  course,
  study,
  week,
};

export function fillTemplate(id: Template, page: DrawingPage): DrawingPage {
  const objects = TEMPLATES[id](kit(page)).map((object) => {
    object.id = crypto.randomUUID();
    return object.toObject();
  });
  return { ...page, json: { objects } };
}
