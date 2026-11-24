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

export function blankPage(
  number: number,
  width = window.innerWidth,
  height = window.innerHeight,
): DrawingPage {
  return {
    id: crypto.randomUUID(),
    name: `Feuille ${number}`,
    json: { objects: [] },
    width,
    height,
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
  return {
    id: page.id,
    name: page.name,
    json: page.json,
    width: page.width || 1000,
    height: page.height || 700,
    ...(page.document ? { document: page.document } : {}),
  };
}
export function normalizeProject(
  value: unknown,
  startBlankOnUpgrade = false,
): Project {
  if (!value || typeof value !== "object") throw new Error("Projet invalide");
  const p = value as Project;
  if (
    p.version !== 1 ||
    typeof p.name !== "string" ||
    !Array.isArray(p.pages) ||
    !p.pages.length ||
    p.pages.length > 1000 ||
    !p.pages.every(validPage)
  )
    throw new Error("Projet invalide");
  if (new Set(p.pages.map((page) => page.id)).size !== p.pages.length)
    throw new Error("Identifiants de feuilles invalides");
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
  } catch {
    /* A fresh sheet is also available without browser storage. */
  }
  const page = blankPage(1);
  return {
    version: 1,
    mode: "paper",
    name: "Mon carnet",
    activePage: page.id,
    pages: [page],
    deletedPages: [],
    nextPageNumber: 2,
  };
}
