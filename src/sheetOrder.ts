export type SheetMove = { id: string; from: number; to: number };

export function moveSheet<T extends { id: string }>(
  sheets: T[],
  id: string,
  to: number,
) {
  const from = sheets.findIndex((sheet) => sheet.id === id);
  if (from < 0 || to < 0 || to >= sheets.length || from === to) return sheets;
  const next = sheets.slice();
  const [sheet] = next.splice(from, 1);
  next.splice(to, 0, sheet);
  return next;
}

export function dropIndex(source: number, slot: number) {
  return slot - Number(slot > source);
}

export const SHEET_ROW_HEIGHT = 66;

export function sheetWindow(count: number, scroll: number, height: number) {
  return {
    start: Math.max(0, Math.floor(scroll / SHEET_ROW_HEIGHT) - 2),
    end: Math.min(count, Math.ceil((scroll + height) / SHEET_ROW_HEIGHT) + 2),
  };
}
