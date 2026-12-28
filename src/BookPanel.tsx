import { useEffect, useMemo, useState, type ComponentProps } from "react";
import type { Exercise } from "./exerciseDetection";
import { bookOutline, hasOutline } from "./outline";
import type { DrawingPage } from "./project";
import { SheetPanel } from "./SheetPanel";
import { useStudioSheets } from "./studioContexts";
import { Icon } from "./icons";
import { plural, t } from "./i18n";

const TABS = [
  ["sheets", "Sheets"],
  ["outline", "Contents"],
] as const;

// The exercises of the PDFs of a book, read when the outline is first opened.
function useExercises(pages: DrawingPage[]) {
  const [found, setFound] = useState<Map<string, Exercise[]>>();
  const now = [
    ...new Set(pages.flatMap(({ document }) => document?.original?.src ?? [])),
  ];
  // Every stroke renews the sheets: only another PDF is worth a new reading.
  const [sources, setSources] = useState(now);
  if (
    now.length !== sources.length ||
    now.some((source, index) => source !== sources[index])
  )
    setSources(now);
  useEffect(() => {
    let active = true;
    void (async () => {
      const { exercisesInSource } = await import("./pdfExercises");
      const next = new Map<string, Exercise[]>();
      for (const source of sources) {
        next.set(source, await exercisesInSource(source));
        if (!active) return;
      }
      if (active) setFound(next);
    })();
    return () => {
      active = false;
    };
  }, [sources]);
  return found;
}

function Outline({ picked }: { picked: () => void }) {
  const { pages, activePage, showExercise, markExercise } = useStudioSheets();
  const found = useExercises(pages);
  const rows = useMemo(
    () => found && bookOutline(pages, found),
    [pages, found],
  );
  if (!rows?.length)
    return (
      <p className="outline-empty" role="status">
        {rows ? t("No exercise in this book.") : t("Looking for exercises…")}
      </p>
    );
  const counted = rows.filter(({ done }) => done !== undefined);
  const done = counted.filter((row) => row.done).length;
  return (
    <>
      <p className="outline-progress" role="status">
        {plural(
          counted.length,
          "{done} of {count} exercise done",
          "{done} of {count} exercises done",
          { done },
        )}
        <span aria-hidden>
          <span style={{ width: `${(100 * done) / counted.length}%` }} />
        </span>
      </p>
      <ul className="outline">
        {rows.map((row, index) => (
          <li key={index}>
            {row.done === undefined ? (
              <span className="outline-tick" />
            ) : (
              <button
                type="button"
                role="checkbox"
                className="outline-tick"
                aria-checked={row.done}
                aria-label={row.title}
                title={row.done ? t("Mark as not done") : t("Mark as done")}
                onClick={() => void markExercise(row)}
              >
                <span>{row.done && <Icon name="check" size={18} />}</span>
              </button>
            )}
            <button
              type="button"
              className="side-row"
              style={{ paddingLeft: 8 + row.level * 14 }}
              aria-current={row.sheet === activePage ? "true" : undefined}
              title={row.title}
              onClick={() => {
                void showExercise(row.sheet, row.y);
                picked();
              }}
            >
              <span>{row.title}</span>
              <small aria-label={t("Sheet {number}", { number: row.number })}>
                {row.number}
              </small>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

// The open book in the sidebar: its sheets, and the exercises they hold.
export function BookPanel(props: ComponentProps<typeof SheetPanel>) {
  const { pages } = useStudioSheets();
  const [chosen, setTab] = useState<"sheets" | "outline">("sheets");
  const outlined = useMemo(() => hasOutline(pages), [pages]);
  if (!outlined) return <SheetPanel {...props} />;
  return (
    <>
      <div className="side-tabs" role="tablist" aria-label={t("Book")}>
        {TABS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`side-tab-${id}`}
            aria-selected={chosen === id}
            aria-controls="side-tab-panel"
            onClick={() => setTab(id)}
          >
            {t(label)}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        id="side-tab-panel"
        aria-labelledby={`side-tab-${chosen}`}
      >
        {chosen === "outline" ? (
          <Outline picked={props.picked} />
        ) : (
          <SheetPanel {...props} />
        )}
      </div>
    </>
  );
}
