import { plural, t } from "./i18n";

export const MAX_PDF_IMPORT_PAGES = 30;

export type PageRangeResult =
  { pages: number[]; error?: undefined } | { pages?: undefined; error: string };

// Reads page lists such as "3-5, 8" or "2 4 6". Pages are 1-based, sorted and
// unique. An open range ("10-") runs to the last page.
export function parsePageRange(
  input: string,
  pageCount: number,
): PageRangeResult {
  const text = input.trim().replace(/\s*[-–]\s*/g, "-");
  if (!text) return { pages: [] };
  const pages = new Set<number>();
  for (const part of text.split(/[\s,;]+/).filter(Boolean)) {
    const match = part.match(/^(\d+)(?:-(\d*))?$/);
    if (!match) return { error: t("“{part}” is not a page number.", { part }) };
    const start = Number(match[1]);
    const end =
      match[2] === undefined
        ? start
        : match[2] === ""
          ? pageCount
          : Number(match[2]);
    if (start < 1 || end < 1 || start > pageCount || end > pageCount)
      return {
        error: plural(
          pageCount,
          "This PDF has {count} page.",
          "This PDF has {count} pages.",
        ),
      };
    const [low, high] = start <= end ? [start, end] : [end, start];
    for (let page = low; page <= high; page++) pages.add(page);
  }
  return { pages: [...pages].sort((a, b) => a - b) };
}

export function formatPageRange(pages: Iterable<number>) {
  const sorted = [...new Set(pages)].sort((a, b) => a - b);
  const parts: string[] = [];
  for (let i = 0; i < sorted.length; i++) {
    const start = sorted[i];
    while (sorted[i + 1] === sorted[i] + 1) i++;
    const end = sorted[i];
    parts.push(
      end === start
        ? `${start}`
        : end === start + 1
          ? `${start}, ${end}`
          : `${start}-${end}`,
    );
  }
  return parts.join(", ");
}
