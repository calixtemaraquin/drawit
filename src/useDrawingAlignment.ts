import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { defaultAlignment, normalizeAlignment, type Guide } from "./alignment";
import { normalizeGuides } from "./project";
import { localRead, localWrite } from "./useAppearance";
import type { DrawingPersistence } from "./useDrawingPersistence";
import type { DrawingSession } from "./useDrawingSession";

const alignmentKey = "drawit.alignment";

export type DrawingAlignment = ReturnType<typeof useDrawingAlignment>;

export function useDrawingAlignment({
  activeRef,
  busy,
  pagesRef,
  setPages,
  persist,
}: DrawingSession & DrawingPersistence) {
  const [options, setOptions] = useState(() => {
    try {
      return normalizeAlignment(JSON.parse(localRead(alignmentKey) ?? "null"));
    } catch {
      return defaultAlignment;
    }
  });
  const liveOptions = useRef(options);
  const x = useRef<HTMLDivElement>(null);
  const y = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    liveOptions.current = options;
  }, [options]);
  useEffect(() => localWrite(alignmentKey, JSON.stringify(options)), [options]);

  const getGuides = useCallback(
    () =>
      pagesRef.current.find((page) => page.id === activeRef.current)?.guides ??
      [],
    [activeRef, pagesRef],
  );

  const changeGuide = useCallback(
    (next?: Guide, previous?: Guide, sheet = activeRef.current) => {
      if (busy.current || sheet !== activeRef.current) return;
      const current = getGuides();
      const remaining = current.filter(
        (guide) =>
          guide.axis !== previous?.axis || guide.value !== previous.value,
      );
      const guides = normalizeGuides(next ? [...remaining, next] : remaining);
      if (
        guides.length === current.length &&
        guides.every(
          (guide, index) =>
            guide.axis === current[index].axis &&
            guide.value === current[index].value,
        )
      )
        return;
      const updatedAt = Date.now();
      pagesRef.current = pagesRef.current.map((page) =>
        page.id === sheet ? { ...page, guides, updatedAt } : page,
      );
      setPages(pagesRef.current);
      persist();
    },
    [activeRef, busy, getGuides, pagesRef, persist, setPages],
  );

  return { options, setOptions, liveOptions, x, y, getGuides, changeGuide };
}
