import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import { searchPdfBook, type PdfSearchHit } from "./pdfSearch";
import { positionOnPage } from "./pdfTextGeometry";
import type { StudioDrawing } from "./studioControls";

export function usePdfSearch(
  d: StudioDrawing,
  inBook: boolean,
  onPdf: boolean,
) {
  const input = useRef<HTMLInputElement>(null);
  const [book, setBook] = useState<string>();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<{
    query: string;
    key: string;
    hits: PdfSearchHit[];
  }>();
  const [index, setIndex] = useState(0);
  const [jump, setJump] = useState<PdfSearchHit>();
  const { activePage, centerOn, loading, pdfTextCache, projectId, switchPage } =
    d;
  const open = inBook && book === projectId;
  const needle = query.trim().normalize("NFKC");
  const key = d.pages
    .filter((sheet) => sheet.document?.original)
    .map(({ id, width, height }) => `${id}:${width}:${height}`)
    .join("/");
  const ready = results?.query === needle && results.key === key;
  const hits = open && ready ? results.hits : [];
  const match = hits[index];

  const show = useCallback(() => {
    setBook(projectId);
    input.current?.focus();
    input.current?.select();
  }, [projectId]);

  function close() {
    setBook(undefined);
    setQuery("");
    setResults(undefined);
    setJump(undefined);
  }

  function changeQuery(value: string) {
    setQuery(value);
    setJump(undefined);
  }

  const startSearch = useEffectEvent(
    async (term: string, signal: AbortSignal) => {
      const hits = await searchPdfBook(d.pages, pdfTextCache, term, signal);
      if (signal.aborted) return;
      const first = Math.max(
        0,
        hits.findIndex((hit) => hit.sheet === activePage),
      );
      setResults({ query: term, key, hits });
      setIndex(first);
      setJump(hits[first]);
    },
  );

  useEffect(() => {
    if (!inBook || (!onPdf && !open)) return;
    function shortcut(event: KeyboardEvent) {
      if (
        !(event.ctrlKey || event.metaKey) ||
        event.key.toLowerCase() !== "f" ||
        document.querySelector("dialog[open]")
      )
        return;
      event.preventDefault();
      show();
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [inBook, onPdf, open, show]);

  useEffect(() => {
    if (!open) {
      setBook(undefined);
      setQuery("");
      setResults(undefined);
      setJump(undefined);
      return;
    }
    input.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open || !needle) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      void startSearch(needle, controller.signal);
    }, 100);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [open, needle, key, pdfTextCache]);

  useEffect(() => {
    if (!open || loading || !jump || jump !== match) return;
    if (jump.sheet !== activePage) {
      void switchPage(jump.sheet).then((opened) => {
        if (!opened)
          setJump((current) => (current === jump ? undefined : current));
      });
      return;
    }
    const center = positionOnPage(jump, jump.width / 2, jump.height / 2);
    centerOn(center.x * jump.scaleX, center.y * jump.scaleY);
    setJump(undefined);
  }, [activePage, centerOn, jump, loading, match, open, switchPage]);

  function move(direction: 1 | -1) {
    if (!hits.length || loading) return;
    const next = (index + direction + hits.length) % hits.length;
    setIndex(next);
    setJump(hits[next]);
  }

  return {
    open,
    input,
    query,
    count: hits.length,
    status: !needle
      ? ""
      : !ready
        ? "Searching…"
        : !hits.length
          ? "No results"
          : `${index + 1} of ${hits.length}`,
    highlight: match?.sheet === activePage && !loading ? match : undefined,
    show,
    close,
    changeQuery,
    move,
  };
}
