import { useCallback } from "react";
import { Group, Line, Text, type FabricObject } from "fabric";
import type { DrawingSession } from "./useDrawingSession";
import type { DrawingTools } from "./useDrawingTools";
import type { DrawingHistory } from "./useDrawingHistory";
import { t } from "./i18n";

export type TableInfo = { rows: number; columns: number; cells: string[] };
function tableInfo(obj: FabricObject | null): TableInfo | null {
  if (!(obj instanceof Group)) return null;
  const match = obj.label?.match(/^(?:Table|Tableau) (\d+) × (\d+)$/);
  const rows = obj.tableRows || Number(match?.[1]);
  const columns = obj.tableColumns || Number(match?.[2]);
  if (!rows || !columns || rows > 12 || columns > 8) return null;
  const texts = obj
    .getObjects()
    .filter((child) => child instanceof Text) as Text[];
  return {
    rows,
    columns,
    cells: Array.from(
      { length: rows * columns },
      (_, i) => texts[i]?.text || "",
    ),
  };
}
function tableCell(
  value: string,
  row: number,
  column: number,
  cellWidth: number,
  color: string,
  offsetX = 0,
  offsetY = 0,
) {
  const cell = new Text(value, {
    left: offsetX + column * cellWidth + 10,
    top: offsetY + row * 52 + 16,
    fontSize: 16,
    fontFamily: "system-ui",
    fill: color,
    selectable: false,
    evented: false,
  });
  cell.scaleX = Math.min(1, (cellWidth - 20) / Math.max(1, cell.width));
  return cell;
}

export function useDrawingTables({
  canvas,
  busy,
  colorRef,
  toolRef,
  setTool,
  configure,
  commit,
  notify,
  selected,
}: DrawingSession & DrawingTools & DrawingHistory) {
  const addTable = useCallback(
    (rows: number, columns: number) => {
      const c = canvas.current;
      if (!c || busy.current) return;
      const width = Math.min(540, (c.width * 0.75) / c.getZoom()),
        height = rows * 52;
      const center = c.getVpCenter(),
        lines: Line[] = [];
      const style = {
        stroke: colorRef.current,
        strokeWidth: 2,
        strokeLineCap: "round" as const,
      };
      for (let row = 0; row <= rows; row++)
        lines.push(new Line([0, row * 52, width, row * 52], style));
      for (let col = 0; col <= columns; col++)
        lines.push(
          new Line(
            [(col * width) / columns, 0, (col * width) / columns, height],
            style,
          ),
        );
      const cells = Array.from({ length: rows * columns }, (_, index) =>
        tableCell(
          "",
          Math.floor(index / columns),
          index % columns,
          width / columns,
          colorRef.current,
        ),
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
      notify(t("Table added. Select it to edit its cells."));
    },
    [canvas, busy, colorRef, toolRef, setTool, configure, commit, notify],
  );
  const updateTableCells = useCallback(
    (values: string[]) => {
      const c = canvas.current;
      const table = c?.getActiveObject();
      const info = tableInfo(table || null);
      if (!c || !(table instanceof Group) || !info || busy.current) return;
      const existing = table
        .getObjects()
        .filter((obj) => obj instanceof Text) as Text[];
      const cellWidth = table.width / info.columns;
      const offsetX = -table.width / 2;
      const offsetY = -table.height / 2;
      const newCells: Text[] = [];
      for (let i = 0; i < info.rows * info.columns; i++) {
        const value = (values[i] || "").replace(/[\r\n]+/g, " ").slice(0, 80);
        const cell = existing[i];
        if (cell) {
          cell.set("text", value);
          cell.scaleX = Math.min(1, (cellWidth - 20) / Math.max(1, cell.width));
        } else {
          newCells.push(
            tableCell(
              value,
              Math.floor(i / info.columns),
              i % info.columns,
              cellWidth,
              colorRef.current,
              offsetX,
              offsetY,
            ),
          );
        }
      }
      if (newCells.length) table.add(...newCells);
      table.dirty = true;
      table.setCoords();
      c.requestRenderAll();
      commit();
      notify(t("Table cells updated."));
    },
    [busy, canvas, colorRef, commit, notify],
  );
  return { addTable, updateTableCells, selectedTable: tableInfo(selected) };
}
