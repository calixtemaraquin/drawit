import type { Canvas } from "fabric";

export type DrawingPage = {
  id: string;
  name: string;
  json: ReturnType<Canvas["toObject"]> | null;
  width: number;
  height: number;
  document?: { src: string; filename: string; pageNumber: number };
};
export type DeletedPage = {
  page: DrawingPage;
  index: number;
  replacementId?: string;
};
export type Project = {
  version: 1;
  mode: "paper";
  name: string;
  activePage: string;
  pages: DrawingPage[];
  deletedPages: DeletedPage[];
  nextPageNumber: number;
};
export const STORAGE_KEY = "drawit.project.v1";
export const SHEET_SIZES = {
  landscape: { width: 1600, height: 1000 },
  a4: { width: 595, height: 842 },
};
export type SheetSize = keyof typeof SHEET_SIZES;

export function blankPage(
  number: number,
  size: SheetSize = "landscape",
): DrawingPage {
  return {
    id: crypto.randomUUID(),
    name: `Sheet ${number}`,
    json: { objects: [] },
    ...SHEET_SIZES[size],
  };
}

function validPage(value: unknown): value is DrawingPage {
  if (!value || typeof value !== "object") return false;
  const page = value as DrawingPage;
  return (
    typeof page.id === "string" &&
    typeof page.name === "string" &&
    (!page.json ||
      (typeof page.json === "object" && Array.isArray(page.json.objects))) &&
    (page.width === undefined ||
      (Number.isFinite(page.width) && page.width > 0 && page.width <= 30000)) &&
    (page.height === undefined ||
      (Number.isFinite(page.height) &&
        page.height > 0 &&
        page.height <= 30000)) &&
    (!page.document ||
      (typeof page.document.src === "string" &&
        /^data:image\/(jpeg|png);base64,/.test(page.document.src) &&
        typeof page.document.filename === "string" &&
        Number.isInteger(page.document.pageNumber)))
  );
}
function normalizePage(page: DrawingPage): DrawingPage {
  const { landscape, a4 } = SHEET_SIZES;
  const size =
    page.width === a4.width && page.height === a4.height ? a4 : landscape;
  return {
    id: page.id,
    name: page.name,
    json: page.json,
    width: page.document ? (page.width ?? 1000) : size.width,
    height: page.document ? (page.height ?? 700) : size.height,
    ...(page.document ? { document: page.document } : {}),
  };
}
export function normalizeProject(
  value: unknown,
  startBlankOnUpgrade = false,
): Project {
  if (!value || typeof value !== "object")
    throw new Error("Invalid Drawit file");
  const p = value as Project;
  if (
    p.version !== 1 ||
    typeof p.name !== "string" ||
    !Array.isArray(p.pages) ||
    !p.pages.length ||
    p.pages.length > 1000 ||
    !p.pages.every(validPage)
  )
    throw new Error("Invalid Drawit file");
  if (new Set(p.pages.map((page) => page.id)).size !== p.pages.length)
    throw new Error("Duplicate sheet IDs");
  const pages = p.pages.map(normalizePage);
  const deletedPages = (Array.isArray(p.deletedPages) ? p.deletedPages : [])
    .filter(
      (item) => item && validPage(item.page) && Number.isInteger(item.index),
    )
    .map((item) => ({ ...item, page: normalizePage(item.page) }));
  let nextPageNumber =
    Number.isInteger(p.nextPageNumber) && p.nextPageNumber > pages.length
      ? p.nextPageNumber
      : pages.length + deletedPages.length + 1;
  let activePage = pages.some((page) => page.id === p.activePage)
    ? p.activePage
    : pages[0].id;
  if (p.mode !== "paper" && startBlankOnUpgrade) {
    const page = blankPage(nextPageNumber++);
    pages.push(page);
    activePage = page.id;
  }
  return {
    version: 1,
    mode: "paper",
    name: p.name,
    activePage,
    pages,
    deletedPages,
    nextPageNumber,
  };
}
export function readProject(): Project {
  try {
    const stored: unknown = JSON.parse(
      localStorage.getItem(STORAGE_KEY) || "null",
    );
    if (stored) return normalizeProject(stored, true);
  } catch {}
  const page = blankPage(1);
  return {
    version: 1,
    mode: "paper",
    name: "My book",
    activePage: page.id,
    pages: [page],
    deletedPages: [],
    nextPageNumber: 2,
  };
}
