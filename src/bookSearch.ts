import {
  objectTexts,
  searchSheets,
  tidy,
  type ContentHit,
  type SearchedSheet,
} from "./contentSearch";
import { readPageLines } from "./pdfPageText";
import { startPdf } from "./pdfReader";
import {
  readAsset,
  readPdfTexts,
  readSavedBook,
  writePdfTexts,
  type LibraryEntry,
} from "./storage";
import { assetReferences } from "./storageAssets";

const HIT_LIMIT = 30;

type PdfSheet = { page: number; sheet: SearchedSheet };
type BookTexts = {
  sheets: SearchedSheet[];
  // PDF pages whose text is still to be read, by file.
  unread: Map<string, PdfSheet[]>;
};

// A book is read again only once a save has changed it.
const books = new Map<
  string,
  { revision?: number; texts: Promise<BookTexts> }
>();

async function readBookTexts(id: string): Promise<BookTexts> {
  const book = await readSavedBook(id);
  const unread: BookTexts["unread"] = new Map();
  const sheets = (book?.pages ?? []).map((page) => {
    const sheet = {
      book: id,
      sheet: page.id,
      name: page.name,
      texts: objectTexts(page.json?.objects ?? []),
    };
    const [file] = assetReferences(page.document?.original);
    if (file) {
      const pages = unread.get(file) ?? [];
      pages.push({ page: page.document!.pageNumber, sheet });
      unread.set(file, pages);
    }
    return sheet;
  });
  return { sheets, unread };
}

function bookTexts({ id, revision }: LibraryEntry) {
  let known = books.get(id);
  if (!known || known.revision !== revision) {
    known = {
      revision,
      // A book that cannot be read must not hide the others.
      texts: readBookTexts(id).catch(() => ({ sheets: [], unread: new Map() })),
    };
    books.set(id, known);
  }
  return known.texts;
}

// Opening a PDF is slow: its lines are kept next to the file for next time.
async function pdfLines(file: string, pages: number[]) {
  const texts = (await readPdfTexts(file)) ?? {};
  const missing = new Set(pages.filter((page) => !texts[page]));
  if (!missing.size) return texts;
  const task = await startPdf((await readAsset(file))!);
  try {
    const pdf = await task.promise;
    for (const page of missing)
      texts[page] = (await readPageLines(pdf, page)).lines.map(({ text }) =>
        tidy(text),
      );
  } finally {
    await task.destroy();
  }
  await writePdfTexts(file, texts);
  return texts;
}

const reading = new Map<string, Promise<void>>();

function readPdfSheets({ unread }: BookTexts, file: string) {
  const sheets = unread.get(file) ?? [];
  const key = `${file}/${sheets[0]?.sheet.book}`;
  let job = reading.get(key);
  if (!job) {
    job = pdfLines(
      file,
      sheets.map(({ page }) => page),
    )
      .then(
        (texts) => {
          for (const { page, sheet } of sheets)
            sheet.texts.push(...texts[page].map((text) => ({ text })));
        },
        () => {},
      )
      .finally(() => {
        unread.delete(file);
        reading.delete(key);
      });
    reading.set(key, job);
  }
  return job;
}

// Reports the sheets book after book, the last edited first. Results never
// move: the ones that come later go below.
export async function searchBooks(
  library: LibraryEntry[],
  query: string,
  signal: AbortSignal,
  report: (hits: ContentHit[], reading: boolean) => void,
) {
  const hits = new Map<string, ContentHit>();
  const add = ({ sheets }: BookTexts) => {
    for (const hit of searchSheets(sheets, query))
      if (hits.size < HIT_LIMIT && !hits.has(`${hit.book}/${hit.sheet}`))
        hits.set(`${hit.book}/${hit.sheet}`, hit);
    report([...hits.values()], hits.size < HIT_LIMIT);
  };
  const withPdf: BookTexts[] = [];
  for (const book of [...library].sort((a, b) => b.updatedAt - a.updatedAt)) {
    const texts = await bookTexts(book);
    if (signal.aborted) return;
    add(texts);
    if (hits.size === HIT_LIMIT) return;
    if (texts.unread.size) withPdf.push(texts);
  }
  // Opening a PDF takes longer, so the texts at hand all go first.
  for (const texts of withPdf)
    for (const file of [...texts.unread.keys()]) {
      await readPdfSheets(texts, file);
      if (signal.aborted) return;
      add(texts);
      if (hits.size === HIT_LIMIT) return;
    }
  report([...hits.values()], false);
}
