import type { Canvas } from "fabric";
import type { Guide } from "./alignment";
import { isPaper, type Paper } from "./paper";
import { t } from "./i18n";

export type PdfOriginal = {
  src: string;
  transform: [number, number, number, number, number, number];
};

export type DrawingPage = {
  id: string;
  name: string;
  json: ReturnType<Canvas["toObject"]> | null;
  width: number;
  height: number;
  guides?: Guide[];
  paper?: Paper;
  updatedAt?: number;
  document?: {
    src: string;
    filename: string;
    pageNumber: number;
    original?: PdfOriginal;
  };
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
export const UNTITLED_BOOK = t("Untitled book");
// Deleted sheets keep their PDF background and original file. Without a
// limit, every deletion would stay in storage and in exported books forever.
export const DELETED_SHEET_LIMIT = 20;

export function rememberDeletedPage(
  deletedPages: DeletedPage[],
  deleted: DeletedPage,
): DeletedPage[] {
  return [...deletedPages, deleted].slice(-DELETED_SHEET_LIMIT);
}
export const STORAGE_KEY = "drawit.project.v1";
export const SHEET_SIZES = {
  landscape: { width: 1600, height: 1000 },
  portrait: { width: 1000, height: 1600 },
  a4: { width: 595, height: 842 },
};
export type SheetSize = keyof typeof SHEET_SIZES;

export function blankPage(
  number: number,
  size: SheetSize = "landscape",
): DrawingPage {
  return {
    id: crypto.randomUUID(),
    name: t("Sheet {number}", { number }),
    json: { objects: [] },
    ...SHEET_SIZES[size],
    updatedAt: Date.now(),
  };
}

export function latestEditedSheet({
  pages,
  activePage,
}: Pick<Project, "pages" | "activePage">) {
  let latest: DrawingPage | undefined;
  for (const page of pages) {
    if ((page.updatedAt ?? 0) > (latest?.updatedAt ?? 0)) latest = page;
  }
  return latest ?? pages.find(({ id }) => id === activePage) ?? pages.at(-1);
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
function mapOriginal(
  page: DrawingPage,
  map: (src: string) => string,
): DrawingPage {
  const document = page.document;
  if (!document?.original || typeof document.original.src !== "string")
    return page;
  return {
    ...page,
    document: {
      ...document,
      original: { ...document.original, src: map(document.original.src) },
    },
  };
}

export function portableProject(project: Project) {
  const pdfSources: string[] = [];
  const indices = new Map<string, number>();
  const pack = (page: DrawingPage) =>
    mapOriginal(page, (src) => {
      let index = indices.get(src);
      if (index === undefined) {
        index = pdfSources.push(src) - 1;
        indices.set(src, index);
      }
      return `drawit-pdf:${index}`;
    });
  return {
    ...project,
    pages: project.pages.map(pack),
    deletedPages: project.deletedPages.map((item) => ({
      ...item,
      page: pack(item.page),
    })),
    ...(pdfSources.length ? { pdfSources } : {}),
  };
}

const GUIDE_LIMIT = 100;

export function normalizeGuides(input: unknown): Guide[] {
  if (!Array.isArray(input)) return [];
  const result = new Map<string, Guide>();
  for (const guide of input) {
    if (result.size >= GUIDE_LIMIT) break;
    if (
      (guide?.axis === "x" || guide?.axis === "y") &&
      Number.isFinite(guide.value) &&
      Math.abs(guide.value) <= 1e6
    ) {
      const value = Math.round(guide.value * 10) / 10 || 0;
      result.set(`${guide.axis}:${value}`, { axis: guide.axis, value });
    }
  }
  return [...result.values()];
}

function normalizePage(page: DrawingPage, pdfSources: unknown): DrawingPage {
  page = mapOriginal(page, (src) => {
    const match = src.match(/^drawit-pdf:(\d+)$/);
    const source: unknown =
      match && Array.isArray(pdfSources) ? pdfSources[Number(match[1])] : src;
    return typeof source === "string" ? source : "";
  });
  const document = page.document;
  const original = document?.original;
  const transform = original?.transform;
  if (
    document &&
    original &&
    (typeof original.src !== "string" ||
      !original.src.startsWith("data:application/pdf;base64,") ||
      !Array.isArray(transform) ||
      transform.length !== 6 ||
      !transform.every(Number.isFinite) ||
      !Number.isFinite(
        transform[0] * transform[3] - transform[1] * transform[2],
      ) ||
      transform[0] * transform[3] === transform[1] * transform[2])
  ) {
    const background = { ...document };
    delete background.original;
    page = { ...page, document: background };
  }
  const { landscape } = SHEET_SIZES;
  const guides = normalizeGuides(page.guides);
  const size =
    Object.values(SHEET_SIZES).find(
      (size) => page.width === size.width && page.height === size.height,
    ) ?? landscape;
  return {
    id: page.id,
    name: page.name,
    json: page.json,
    width: page.document ? (page.width ?? 1000) : size.width,
    height: page.document ? (page.height ?? 700) : size.height,
    ...(page.document ? { document: page.document } : {}),
    ...(!page.document && isPaper(page.paper) && page.paper !== "plain"
      ? { paper: page.paper }
      : {}),
    ...(guides.length ? { guides } : {}),
    ...(Number.isFinite(page.updatedAt) && (page.updatedAt ?? 0) > 0
      ? { updatedAt: page.updatedAt }
      : {}),
  };
}
export function normalizeProject(
  value: unknown,
  startBlankOnUpgrade = false,
): Project {
  if (!value || typeof value !== "object")
    throw new Error(t("Invalid Drawit file"));
  const p = value as Project & { pdfSources?: unknown };
  if (
    p.version !== 1 ||
    typeof p.name !== "string" ||
    !Array.isArray(p.pages) ||
    !p.pages.length ||
    p.pages.length > 1000 ||
    !p.pages.every(validPage)
  )
    throw new Error(t("Invalid Drawit file"));
  if (new Set(p.pages.map((page) => page.id)).size !== p.pages.length)
    throw new Error(t("Duplicate sheet IDs"));
  const pages = p.pages.map((page) => normalizePage(page, p.pdfSources));
  const validDeletions = (
    Array.isArray(p.deletedPages) ? p.deletedPages : []
  ).filter(
    (item) => item && validPage(item.page) && Number.isInteger(item.index),
  );
  const deletedPages = validDeletions
    .slice(-DELETED_SHEET_LIMIT)
    .map((item) => ({ ...item, page: normalizePage(item.page, p.pdfSources) }));
  let nextPageNumber =
    Number.isInteger(p.nextPageNumber) && p.nextPageNumber > pages.length
      ? p.nextPageNumber
      : pages.length + validDeletions.length + 1;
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
export function readProject(size: SheetSize = "landscape"): Project {
  try {
    const stored: unknown = JSON.parse(
      localStorage.getItem(STORAGE_KEY) || "null",
    );
    if (stored) return normalizeProject(stored, true);
  } catch {}
  const page = blankPage(1, size);
  return {
    version: 1,
    mode: "paper",
    name: UNTITLED_BOOK,
    activePage: page.id,
    pages: [page],
    deletedPages: [],
    nextPageNumber: 2,
  };
}
