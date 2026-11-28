import { useCallback, useMemo, useState } from "react";
import { Group, Line, Point, util, type TPointerEventInfo } from "fabric";
import type { DrawingSession } from "./useDrawingSession";
import type { DrawingTools } from "./useDrawingTools";
import type { DrawingHistory } from "./useDrawingHistory";
import {
  cellBox,
  fittedCellText,
  tableGrid,
  tableInfo,
  TABLE_ROW_HEIGHT,
} from "./tableCells";
import { t } from "./i18n";

type CellTarget = {
  table: Group;
  index: number;
  sheet: string;
};

function cellUnderPointer(
  info: NonNullable<ReturnType<typeof tableInfo>>,
  point: { x: number; y: number },
) {
  const { x, y } = new Point(point).transform(
    util.invertTransform(info.table.calcTransformMatrix()),
  );
  const grid = tableGrid(info);
  const column = Math.floor((x - grid.x) / grid.width);
  const row = Math.floor((y - grid.y) / grid.height);
  if (column >= 0 && column < info.columns && row >= 0 && row < info.rows)
    return row * info.columns + column;
}

export function useDrawingTables({
  activePage,
  activeRef,
  canvas,
  busy,
  color,
  colorRef,
  toolRef,
  activeTool,
  setTool,
  configure,
  commit,
  notify,
  selected,
}: DrawingSession & DrawingTools & DrawingHistory) {
  const [target, setTarget] = useState<CellTarget | null>(null);
  const addTable = useCallback(
    (rows: number, columns: number) => {
      const c = canvas.current;
      if (!c || busy.current) return;
      const width = Math.max(
        columns * 24,
        Math.min(540, (c.width * 0.75) / c.getZoom()),
      );
      const height = rows * TABLE_ROW_HEIGHT;
      const center = c.getVpCenter();
      const lines: Line[] = [];
      const style = {
        stroke: colorRef.current,
        strokeWidth: 2,
        strokeLineCap: "round" as const,
      };
      for (let row = 0; row <= rows; row++)
        lines.push(
          new Line(
            [0, row * TABLE_ROW_HEIGHT, width, row * TABLE_ROW_HEIGHT],
            style,
          ),
        );
      for (let col = 0; col <= columns; col++)
        lines.push(
          new Line(
            [(col * width) / columns, 0, (col * width) / columns, height],
            style,
          ),
        );
      const grid = {
        x: 0,
        y: 0,
        width: width / columns,
        height: TABLE_ROW_HEIGHT,
      };
      const cells = Array.from({ length: rows * columns }, (_, index) =>
        fittedCellText("", cellBox(grid, columns, index), colorRef.current),
      );
      const table = new Group([...lines, ...cells], {
        left: center.x - width / 2,
        top: center.y - height / 2,
      });
      table.label = `Table ${rows} × ${columns}`;
      table.tableRows = rows;
      table.tableColumns = columns;
      c.add(table);
      toolRef.current = "select";
      setTool("select");
      configure();
      c.setActiveObject(table);
      commit();
      notify(t("Table added. Double-click a cell to type."));
    },
    [canvas, busy, colorRef, toolRef, setTool, configure, commit, notify],
  );

  const writeCells = useCallback(
    (info: NonNullable<ReturnType<typeof tableInfo>>, values: string[]) => {
      const { table, columns, texts, cells } = info;
      const grid = tableGrid(info);
      const children = table.getObjects();
      const matrix = table.calcTransformMatrix();
      const replacements = cells.flatMap((value, index) => {
        const previous = texts[index];
        const next = values[index] ?? value;
        if (previous && next === value) return [];
        const fill =
          previous?.fill ??
          children.find((child) => child instanceof Line)?.stroke;
        const cell = fittedCellText(
          next,
          cellBox(grid, columns, index),
          typeof fill === "string" ? fill : colorRef.current,
        );
        // Group.add takes objects in scene coordinates.
        util.addTransformToObject(cell, matrix);
        return [{ previous, cell }];
      });
      if (!replacements.length) return;
      table.remove(
        ...replacements.flatMap(({ previous }) => (previous ? [previous] : [])),
      );
      table.add(...replacements.map(({ cell }) => cell));
      for (const { previous, cell } of replacements)
        if (previous) table.moveObjectTo(cell, children.indexOf(previous));
      table.setCoords();
      canvas.current?.requestRenderAll();
      commit();
    },
    [canvas, colorRef, commit],
  );

  const updateTableCells = useCallback(
    (values: string[]) => {
      const info = tableInfo(canvas.current?.getActiveObject());
      if (!info || busy.current) return;
      writeCells(info, values);
      notify(t("Table cells updated."));
    },
    [busy, canvas, notify, writeCells],
  );

  const startCell = useCallback(
    (table: Group, index: number) => {
      const c = canvas.current;
      if (!c || busy.current) return;
      if (toolRef.current !== "select") {
        toolRef.current = "select";
        setTool("select");
        configure();
      }
      c.setActiveObject(table);
      c.requestRenderAll();
      setTarget({ table, index, sheet: activeRef.current });
    },
    [activeRef, busy, canvas, configure, setTool, toolRef],
  );

  const openTableCell = useCallback(
    (point?: { x: number; y: number }) => {
      const c = canvas.current;
      if (!c || busy.current) return false;
      if (point) {
        for (const object of c.getObjects().reverse()) {
          const info = object.visible && tableInfo(object);
          if (!info) continue;
          const index = cellUnderPointer(info, point);
          if (index === undefined) continue;
          startCell(info.table, index);
          return true;
        }
      }
      const info = tableInfo(c.getActiveObject());
      if (!info) return false;
      startCell(info.table, 0);
      return true;
    },
    [busy, canvas, startCell],
  );

  const watchTableEdits = useCallback(() => {
    const c = canvas.current;
    if (!c) return;
    const edit = ({ target, scenePoint }: TPointerEventInfo) => {
      if (activeTool() !== "select" || busy.current) return;
      const info = tableInfo(target);
      if (!info) return;
      const index = cellUnderPointer(info, scenePoint);
      if (index !== undefined) startCell(info.table, index);
    };
    return c.on("mouse:dblclick", edit);
  }, [activeTool, busy, canvas, startCell]);

  const editTableCell = useCallback(
    (editing: CellTarget, value?: string, step = 0) => {
      const c = canvas.current;
      const info = tableInfo(editing.table);
      if (
        c &&
        info &&
        !busy.current &&
        activeRef.current === editing.sheet &&
        c.getObjects().includes(editing.table)
      ) {
        if (value !== undefined && value !== info.cells[editing.index]) {
          const values = [...info.cells];
          values[editing.index] = value;
          writeCells(info, values);
        }
        const index = editing.index + step;
        if (step && index >= 0 && index < info.cells.length) {
          setTarget({ ...editing, index });
          return;
        }
      }
      setTarget((current) => (current === editing ? null : current));
    },
    [activeRef, busy, canvas, writeCells],
  );

  const tableCellEditor = useMemo(() => {
    if (!target || target.sheet !== activePage) return null;
    const editing = tableInfo(target.table);
    if (!editing) return null;
    return {
      target,
      row: Math.floor(target.index / editing.columns) + 1,
      column: (target.index % editing.columns) + 1,
      box: cellBox(tableGrid(editing), editing.columns, target.index),
      value: editing.cells[target.index],
      color: editing.texts[target.index]?.fill ?? color,
    };
  }, [activePage, color, target]);

  return {
    addTable,
    updateTableCells,
    selectedTable: tableInfo(selected),
    openTableCell,
    watchTableEdits,
    editTableCell,
    tableCellEditor,
  };
}
