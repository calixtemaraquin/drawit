import { Group, Line, Text, Textbox, util, type FabricObject } from "fabric";
import { sheetFont } from "./sheetFont";

export const TABLE_CELL_LIMIT = 400;
export const TABLE_ROW_HEIGHT = 52;

export type TableInfo = { rows: number; columns: number; cells: string[] };

export function tableInfo(object: FabricObject | null | undefined) {
  if (!(object instanceof Group) || object.locked) return null;
  const match = object.label?.match(/^(?:Table|Tableau) (\d+) × (\d+)$/);
  const rows = object.tableRows || Number(match?.[1]);
  const columns = object.tableColumns || Number(match?.[2]);
  if (
    !Number.isInteger(rows) ||
    rows < 1 ||
    rows > 12 ||
    !Number.isInteger(columns) ||
    columns < 1 ||
    columns > 8
  )
    return null;
  const texts = object.getObjects().filter((child) => child instanceof Text);
  return {
    table: object,
    rows,
    columns,
    texts,
    cells: Array.from(
      { length: rows * columns },
      (_, i) => texts[i]?.text ?? "",
    ),
  };
}

export function tableGrid({
  table,
  rows,
  columns,
}: {
  table: Group;
  rows: number;
  columns: number;
}) {
  const rules = table
    .getObjects()
    .filter(
      (child): child is Line => child instanceof Line && child.height === 0,
    );
  const first = rules[0];
  if (first && rules.length === rows + 1) {
    const top = first.getRelativeCenterPoint();
    const bottom = rules[rows].getRelativeCenterPoint();
    return {
      x: top.x - first.width / 2,
      y: top.y,
      width: first.width / columns,
      height: (bottom.y - top.y) / rows,
    };
  }
  return {
    x: -table.width / 2,
    y: -table.height / 2,
    width: table.width / columns,
    height: table.height / rows,
  };
}

export function cellBox(
  grid: ReturnType<typeof tableGrid>,
  columns: number,
  index: number,
) {
  return {
    x: grid.x + (index % columns) * grid.width,
    y: grid.y + Math.floor(index / columns) * grid.height,
    width: grid.width,
    height: grid.height,
    padX: Math.min(8, grid.width * 0.15),
    padY: Math.min(6, grid.height * 0.15),
  };
}

export function fittedCellText(
  value: string,
  box: ReturnType<typeof cellBox>,
  fill: string,
  fontFamily: string,
) {
  const width = Math.max(1, box.width - 2 * box.padX);
  const height = Math.max(1, box.height - 2 * box.padY);
  const text = new Textbox(value, {
    left: box.x + box.padX,
    top: box.y + box.padY,
    originX: "left",
    originY: "top",
    width,
    fontSize: 16,
    fontFamily,
    lineHeight: 1.05,
    fill,
    strokeWidth: 0,
    selectable: false,
    evented: false,
  });
  if (text.width > width) text.set({ width, splitByGrapheme: true });
  if (text.width <= width && text.height <= height) return text;

  let min = 1;
  let max = 16;
  while (max - min > 1) {
    const fontSize = Math.floor((min + max) / 2);
    text.set({ width, fontSize });
    if (text.width <= width && text.height <= height) min = fontSize;
    else max = fontSize;
  }
  text.set({ width, fontSize: min });
  const scale = Math.min(1, width / text.width, height / text.height);
  text.set({ scaleX: scale, scaleY: scale });
  return text;
}

// Writes the cells whose text or font changes, and says whether there were any.
export function writeCells(
  info: NonNullable<ReturnType<typeof tableInfo>>,
  values: string[],
  color: string,
  font?: string,
) {
  const { table, columns, texts, cells } = info;
  const grid = tableGrid(info);
  const children = table.getObjects();
  const matrix = table.calcTransformMatrix();
  const replacements = cells.flatMap((value, index) => {
    const previous = texts[index];
    const next = values[index] ?? value;
    const family = font ?? previous?.fontFamily ?? sheetFont();
    if (previous && next === value && family === previous.fontFamily) return [];
    const fill =
      previous?.fill ?? children.find((child) => child instanceof Line)?.stroke;
    const cell = fittedCellText(
      next,
      cellBox(grid, columns, index),
      typeof fill === "string" ? fill : color,
      family,
    );
    // Group.add takes objects in scene coordinates.
    util.addTransformToObject(cell, matrix);
    return [{ previous, cell }];
  });
  if (!replacements.length) return false;
  table.remove(
    ...replacements.flatMap(({ previous }) => (previous ? [previous] : [])),
  );
  table.add(...replacements.map(({ cell }) => cell));
  for (const { previous, cell } of replacements)
    if (previous) table.moveObjectTo(cell, children.indexOf(previous));
  table.setCoords();
  return true;
}
