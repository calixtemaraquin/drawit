import { useSnapshot } from "./studioContexts";
import { useStudioAction } from "./useStudioAction";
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
import { t } from "./i18n";

export function usePdfSearch(
  d: Pick<
    StudioDrawing,
    | "activePage"
    | "centerOn"
    | "loading"
    | "pages"
    | "pdfTextCache"
    | "projectId"
    | "switchPage"
  >,
  inBook: boolean,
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

  // Opens the bar of a book with its words already typed.
  const find = useStudioAction((id: string, words: string) => {
    setBook(id);
    setQuery(words);
  });

  const close = useStudioAction(() => {
    setBook(undefined);
    setQuery("");
    setResults(undefined);
    setJump(undefined);
  });

  const changeQuery = useStudioAction((value: string) => {
    setQuery(value);
    setJump(undefined);
  });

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

  const move = useStudioAction((direction: 1 | -1) => {
    if (!hits.length || loading) return;
    const next = (index + direction + hits.length) % hits.length;
    setIndex(next);
    setJump(hits[next]);
  });

  return useSnapshot({
    open,
    input,
    query,
    count: hits.length,
    status: !needle
      ? ""
      : !ready
        ? t("Searching…")
        : !hits.length
          ? t("No results")
          : t("{index} of {count}", { index: index + 1, count: hits.length }),
    highlight: match?.sheet === activePage && !loading ? match : undefined,
    show,
    find,
    close,
    changeQuery,
    move,
  });
}
