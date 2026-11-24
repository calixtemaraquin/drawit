import { useEffect, useMemo, useState } from "react";
import type { DrawingSession } from "./useDrawingSession";
import { PdfTextCache, type PdfPageText } from "./pdfPageText";

export function usePdfText({
  activePage,
  pages,
  projectId,
  loading,
}: DrawingSession) {
  const cache = useMemo(() => new PdfTextCache(), [projectId]);
  const [loaded, setLoaded] = useState<{
    sheet: string;
    cache: PdfTextCache;
    text?: PdfPageText;
  }>();
  const { document, width, height } =
    pages.find(({ id }) => id === activePage) ?? {};

  useEffect(() => () => cache.clear(), [cache]);
  useEffect(() => {
    if (loading || !document?.original || !width || !height) return;
    let active = true;
    const timer = setTimeout(() => {
      void cache.get({ document, width, height }).then((text) => {
        if (active) setLoaded({ sheet: activePage, cache, text });
      });
    }, 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [activePage, document, width, height, loading, cache]);

  const pdfText =
    !loading && loaded?.cache === cache && loaded.sheet === activePage
      ? loaded.text
      : undefined;
  return { pdfText, pdfTextCache: cache };
}
