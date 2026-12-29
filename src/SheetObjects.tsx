import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { ActiveSelection } from "fabric";
import { shownPageText } from "./annotations";
import { sheetItems } from "./sheetObjects";
import {
  useStudioSelection,
  useStudioTools,
  useStudioView,
} from "./studioContexts";
import { t } from "./i18n";

// The sheet in words, for a screen reader, and a way to select without a
// pointer. It only shows while the keyboard is in it.
export function SheetObjects() {
  const { objects, selected, showObjects } = useStudioSelection();
  const { tool, selectionMode } = useStudioTools();
  const { pdfText, canvasEl } = useStudioView();
  const items = useMemo(() => sheetItems(objects), [objects]);
  const list = useRef<HTMLOListElement>(null);
  const inside = useRef(false);
  const [place, setPlace] = useState(0);
  const at = Math.min(place, items.length - 1);
  // The text tool already lays the page text over the sheet.
  const page = useMemo(
    () => tool !== "text-select" && pdfText && shownPageText(pdfText, objects),
    [tool, pdfText, objects],
  );
  const active =
    selected instanceof ActiveSelection
      ? selected.getObjects()
      : selected
        ? [selected]
        : [];
  const focus = (index: number) =>
    list.current?.querySelectorAll("button")[index]?.focus();
  // What had the focus may have been deleted: it goes to what is left.
  useLayoutEffect(() => {
    if (!inside.current || document.activeElement !== document.body) return;
    if (items.length) return focus(at);
    inside.current = false;
    canvasEl.current?.parentElement
      ?.querySelector<HTMLElement>("[tabindex]")
      ?.focus();
  }, [items.length, at, canvasEl]);
  if (!items.length && !page) return null;
  return (
    <section className="sheet-objects" aria-label={t("Objects on this sheet")}>
      {page && <p className="sheet-objects-page">{page}</p>}
      {items.length > 0 && (
        <>
          <p id="sheet-objects-help">
            {t("Arrow keys to browse, Enter to select, Tab to act on it.")}
          </p>
          <ol
            ref={list}
            aria-describedby="sheet-objects-help"
            onFocus={() => (inside.current = true)}
            onBlur={({ target }) =>
              // Once React is done: a deleted row has not lost the focus, the
              // list has yet to pass it on.
              queueMicrotask(() => {
                if (target.isConnected)
                  inside.current = !!list.current?.contains(
                    document.activeElement,
                  );
              })
            }
            onKeyDown={(event) => {
              if (event.altKey || event.ctrlKey || event.metaKey) return;
              if (event.key === "Enter" && event.shiftKey) {
                // In Firefox, the click made by a key does not tell of Shift.
                event.preventDefault();
                return showObjects(items[at].ids, true);
              }
              const next = {
                ArrowDown: at + 1,
                ArrowUp: at - 1,
                Home: 0,
                End: items.length - 1,
              }[event.key];
              if (next === undefined) return;
              event.preventDefault();
              focus(Math.max(0, Math.min(next, items.length - 1)));
            }}
          >
            {items.map(({ ids, kind, text }, index) => (
              // By place: when one is deleted, the focus is on the next one.
              <li key={index}>
                <button
                  type="button"
                  tabIndex={index === at ? 0 : -1}
                  aria-pressed={ids.every((id) =>
                    active.some((object) => object.id === id),
                  )}
                  onFocus={() => setPlace(index)}
                  onClick={(event) =>
                    showObjects(ids, event.shiftKey || selectionMode === "tap")
                  }
                >
                  <span>
                    <strong>{kind}</strong> {text}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
