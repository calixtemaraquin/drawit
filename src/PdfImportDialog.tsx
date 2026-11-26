import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { CommandDialog } from "./CommandDialogs";
import { renderPdfPreview, type OpenedPdf } from "./documents";
import {
  formatPageRange,
  MAX_PDF_IMPORT_PAGES,
  parsePageRange,
} from "./pdfPageRange";
import "./pdf-import.css";

type RenderPreview = (pageNumber: number) => Promise<string | undefined>;

export function PdfImportDialog({
  pdf,
  importPages,
  close,
}: {
  pdf: OpenedPdf;
  importPages: (pageNumbers: number[]) => void;
  close: () => void;
}) {
  const { pageCount } = pdf;
  const all = Array.from({ length: pageCount }, (_, index) => index + 1);
  const [selected, setSelected] = useState<ReadonlySet<number>>(
    () => new Set(pageCount <= MAX_PDF_IMPORT_PAGES ? all : []),
  );
  const [rangeText, setRangeText] = useState(() => formatPageRange(selected));
  const [rangeError, setRangeError] = useState("");
  const anchor = useRef<number>(undefined);
  const shift = useRef(false);
  const render = usePreviews(pdf);

  const count = selected.size;
  const tooMany = count > MAX_PDF_IMPORT_PAGES;
  const status =
    rangeError ||
    (tooMany
      ? `Choose up to ${MAX_PDF_IMPORT_PAGES} pages at a time.`
      : count
        ? `${count} of ${pageCount} pages selected`
        : pageCount > MAX_PDF_IMPORT_PAGES
          ? `Choose the pages to import, up to ${MAX_PDF_IMPORT_PAGES} at a time.`
          : "No page selected");

  function choose(next: ReadonlySet<number>) {
    setSelected(next);
    setRangeText(formatPageRange(next));
    setRangeError("");
  }

  function toggle(pageNumber: number) {
    const on = !selected.has(pageNumber);
    const next = new Set(selected);
    const from =
      shift.current && anchor.current !== undefined
        ? anchor.current
        : pageNumber;
    for (
      let page = Math.min(from, pageNumber);
      page <= Math.max(from, pageNumber);
      page++
    ) {
      if (on) next.add(page);
      else next.delete(page);
    }
    anchor.current = pageNumber;
    choose(next);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!count || tooMany || rangeError) return;
    importPages([...selected].sort((a, b) => a - b));
  }

  return (
    <CommandDialog
      id="pdf-import-title"
      title="Import PDF pages"
      close={close}
      className="pdf-import-dialog"
    >
      <form onSubmit={submit}>
        <p className="pdf-import-file">
          <strong>{pdf.file.name}</strong> · {pageCount} pages
        </p>
        <div className="pdf-import-range">
          <label>
            Pages
            <input
              value={rangeText}
              placeholder="For example 3-5, 8"
              aria-describedby="pdf-import-status"
              aria-invalid={!!rangeError}
              onChange={(event) => {
                const text = event.currentTarget.value;
                setRangeText(text);
                const result = parsePageRange(text, pageCount);
                if (result.error) setRangeError(result.error);
                else {
                  setRangeError("");
                  setSelected(new Set(result.pages));
                }
              }}
            />
          </label>
          {pageCount <= MAX_PDF_IMPORT_PAGES && (
            <button
              type="button"
              className="secondary-button"
              disabled={count === pageCount}
              onClick={() => choose(new Set(all))}
            >
              Select all
            </button>
          )}
          <button
            type="button"
            className="secondary-button"
            disabled={!count}
            onClick={() => choose(new Set())}
          >
            Clear
          </button>
        </div>
        <ul className="pdf-import-grid" aria-label="Pages of the PDF">
          {all.map((pageNumber) => (
            <li key={pageNumber}>
              <label
                className="pdf-import-page"
                data-selected={selected.has(pageNumber) || undefined}
              >
                <input
                  type="checkbox"
                  checked={selected.has(pageNumber)}
                  aria-label={`Page ${pageNumber}`}
                  onClick={(event) => (shift.current = event.shiftKey)}
                  onChange={() => toggle(pageNumber)}
                />
                <PagePreview pageNumber={pageNumber} render={render} />
                <span className="pdf-import-number">{pageNumber}</span>
              </label>
            </li>
          ))}
        </ul>
        <p
          id="pdf-import-status"
          role="status"
          className={rangeError || tooMany ? "pdf-import-error" : undefined}
        >
          {status}
        </p>
        <div className="clip-actions">
          <button type="button" className="secondary-button" onClick={close}>
            Cancel
          </button>
          <button
            type="submit"
            className="primary-button"
            disabled={!count || tooMany || !!rangeError}
          >
            {count === 1 ? "Import 1 page" : `Import ${count} pages`}
          </button>
        </div>
      </form>
    </CommandDialog>
  );
}

// Renders previews one at a time, as they scroll into view, and frees them
// when the dialog closes.
function usePreviews(pdf: OpenedPdf): RenderPreview {
  const urls = useRef(new Set<string>());
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const controller = useRef<AbortController>(undefined);
  useEffect(() => {
    const current = new AbortController();
    const created = urls.current;
    controller.current = current;
    return () => {
      current.abort();
      for (const url of created) URL.revokeObjectURL(url);
      created.clear();
    };
  }, []);
  return useCallback(
    (pageNumber: number) => {
      const job = queue.current.then(async () => {
        const signal = controller.current?.signal;
        if (!signal || signal.aborted) return undefined;
        const blob = await renderPdfPreview(pdf, pageNumber, 240, signal);
        if (signal.aborted) return undefined;
        const url = URL.createObjectURL(blob);
        urls.current.add(url);
        return url;
      });
      queue.current = job.catch(() => undefined);
      return job.catch(() => undefined);
    },
    [pdf],
  );
}

function PagePreview({
  pageNumber,
  render,
}: {
  pageNumber: number;
  render: RenderPreview;
}) {
  const frame = useRef<HTMLSpanElement>(null);
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    const node = frame.current;
    if (!node) return;
    let active = true;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        void render(pageNumber).then((next) => {
          if (active && next) setUrl(next);
        });
      },
      { rootMargin: "240px" },
    );
    observer.observe(node);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [pageNumber, render]);
  return (
    <span ref={frame} className="pdf-import-preview" data-loaded={!!url}>
      {url && <img src={url} alt="" draggable={false} />}
    </span>
  );
}
