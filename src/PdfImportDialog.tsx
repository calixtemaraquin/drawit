import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { OCR_AVAILABLE } from "./ocrSupport";
import { CommandDialog } from "./CommandDialogs";
import { renderPdfPreview, type OpenedPdf } from "./documents";
import { ExerciseFrame } from "./ExerciseFrame";
import {
  textInParts,
  type Exercise,
  type ExercisePart,
} from "./exerciseDetection";
import { EXERCISE_LAYOUTS, type ExerciseLayout } from "./exerciseLayout";
import { exercisePreview, findExercises } from "./pdfExercises";
import {
  formatPageRange,
  MAX_PDF_IMPORT_PAGES,
  parsePageRange,
} from "./pdfPageRange";
import { IconButton } from "./studioControls";
import "./pdf-import.css";
import { plural, t } from "./i18n";

type RenderPreview = (pageNumber: number) => Promise<string | undefined>;

export function PdfImportDialog({
  pdf,
  importPages,
  importExercises,
  close,
}: {
  pdf: OpenedPdf;
  importPages: (pageNumbers: number[], noExercise: boolean) => void;
  importExercises: (exercises: Exercise[], layout: ExerciseLayout) => void;
  close: () => void;
}) {
  const [found, setFound] = useState({
    exercises: pdf.exercises ?? [],
    pages: pdf.pages ?? [],
  });
  // The frames changed by hand, by exercise.
  const [frames, setFrames] = useState<
    Record<string, ExercisePart[] | undefined>
  >({});
  const exercises = useMemo(
    () =>
      found.exercises.map((exercise) => {
        const parts = frames[exercise.id];
        return parts
          ? { ...exercise, parts, text: textInParts(found.pages, parts) }
          : exercise;
      }),
    [found, frames],
  );
  const [scanned, setScanned] = useState(pdf.scanned);
  const [searching, setSearching] = useState<string | undefined>(
    pdf.exercises ? undefined : t("Looking for exercises…"),
  );
  const [tab, setTab] = useState<"exercises" | "pages">(
    exercises.length ? "exercises" : "pages",
  );
  // Once someone starts choosing pages, found exercises no longer take over.
  const touched = useRef(false);
  useEffect(() => {
    if (pdf.exercises) return;
    const controller = new AbortController();
    void findExercises(pdf.document, setSearching, controller.signal)
      .then((found) => {
        if (controller.signal.aborted) return;
        setFound(found);
        setScanned(found.scanned);
        if (found.exercises.length && !touched.current) {
          setTab("exercises");
          // The page field had focus and is gone: move to the first exercise.
          requestAnimationFrame(() =>
            document
              .querySelector<HTMLInputElement>(".exercise-list input")
              ?.focus(),
          );
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setSearching(undefined);
      });
    return () => controller.abort();
  }, [pdf]);
  const [reading, setReading] = useState<{ busy: boolean; message: string }>();
  const reader = useRef<AbortController>(undefined);
  useEffect(() => () => reader.current?.abort(), []);
  const canRead =
    !!scanned && OCR_AVAILABLE && !exercises.length && !reading?.busy;

  async function readScan() {
    reader.current?.abort();
    const controller = new AbortController();
    reader.current = controller;
    setReading({ busy: true, message: t("Loading text recognition…") });
    try {
      const { recognizeExercises } = await import("./ocr");
      const found = await recognizeExercises(
        pdf.document,
        (message) => setReading({ busy: true, message }),
        controller.signal,
      );
      if (controller.signal.aborted) return;
      if (found.exercises.length) {
        setFound(found);
        setTab("exercises");
        setReading(undefined);
      } else
        setReading({
          busy: false,
          message: t("No exercise headings were found in the scan."),
        });
    } catch {
      if (!controller.signal.aborted)
        setReading({
          busy: false,
          message: t("Text recognition failed. Choose the pages instead."),
        });
    }
  }
  const noExercise = !searching && !exercises.length;
  const tabs = [
    ["exercises", "Exercises", exercises.length],
    ["pages", "Pages", pdf.pageCount],
  ] as const;
  return (
    <CommandDialog
      id="pdf-import-title"
      title={t("Import from PDF")}
      close={close}
      className="pdf-import-dialog"
    >
      <p className="pdf-import-file">
        <strong>{pdf.file.name}</strong> ·{" "}
        {plural(pdf.pageCount, "{count} page", "{count} pages")}
        {/* On the same line, so nothing moves when the search ends. */}
        <span className="pdf-import-searching" role="status">
          {searching
            ? ` · ${searching}`
            : noExercise && !scanned
              ? ` · ${t("No exercise found.")}`
              : ""}
        </span>
      </p>
      {scanned && !exercises.length && OCR_AVAILABLE && (
        <div className="pdf-import-scan">
          <p>
            {t(
              "This PDF is a scan without text. Read it to find its exercises.",
            )}
          </p>
          <button
            type="button"
            className="secondary-button"
            disabled={!canRead}
            onClick={() => void readScan()}
          >
            {t("Read the text (OCR)")}
          </button>
          {reading && (
            <span role="status" aria-live="polite">
              {reading.message}
            </span>
          )}
        </div>
      )}
      {exercises.length > 0 && (
        <div
          className="pdf-import-tabs"
          role="tablist"
          aria-label={t("Import")}
        >
          {tabs.map(([id, label, count]) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={`pdf-import-tab-${id}`}
              aria-selected={tab === id}
              aria-controls={`pdf-import-panel-${id}`}
              onClick={() => setTab(id)}
            >
              {t(label)} <span>{count}</span>
            </button>
          ))}
        </div>
      )}
      <div
        role={exercises.length ? "tabpanel" : undefined}
        onPointerDownCapture={() => (touched.current = true)}
        onKeyDownCapture={() => (touched.current = true)}
        id={`pdf-import-panel-${tab}`}
        aria-labelledby={exercises.length ? `pdf-import-tab-${tab}` : undefined}
      >
        {tab === "exercises" ? (
          <ExercisesPanel
            pdf={pdf}
            exercises={exercises}
            found={found.exercises}
            frame={(id, parts) =>
              setFrames((frames) => ({ ...frames, [id]: parts }))
            }
            importExercises={importExercises}
            close={close}
          />
        ) : (
          <PagesPanel
            pdf={pdf}
            importPages={(pages) => importPages(pages, noExercise)}
            close={close}
          />
        )}
      </div>
    </CommandDialog>
  );
}

function PagesPanel({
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
      ? t("Choose up to {MAX_PDF_IMPORT_PAGES} pages at a time.", {
          MAX_PDF_IMPORT_PAGES: MAX_PDF_IMPORT_PAGES,
        })
      : count
        ? plural(
            count,
            "{count} of {pageCount} pages selected#one",
            "{count} of {pageCount} pages selected",
            { pageCount },
          )
        : pageCount > MAX_PDF_IMPORT_PAGES
          ? t(
              "Choose the pages to import, up to {MAX_PDF_IMPORT_PAGES} at a time.",
              { MAX_PDF_IMPORT_PAGES: MAX_PDF_IMPORT_PAGES },
            )
          : t("No page selected"));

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
    <form onSubmit={submit}>
      <div className="pdf-import-range">
        <label>
          {t("Pages")}
          <input
            value={rangeText}
            placeholder={t("For example 3-5, 8")}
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
            {t("Select all")}
          </button>
        )}
        <button
          type="button"
          className="secondary-button"
          disabled={!count}
          onClick={() => choose(new Set())}
        >
          {t("Clear")}
        </button>
      </div>
      <ul className="pdf-import-grid" aria-label={t("Pages of the PDF")}>
        {all.map((pageNumber) => (
          <li key={pageNumber}>
            <label
              className="pdf-import-page"
              data-selected={selected.has(pageNumber) || undefined}
            >
              <input
                type="checkbox"
                checked={selected.has(pageNumber)}
                aria-label={t("Page {pageNumber}", { pageNumber: pageNumber })}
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
          {t("Cancel")}
        </button>
        <button
          type="submit"
          className="primary-button"
          disabled={!count || tooMany || !!rangeError}
        >
          {count === 1
            ? t("Import 1 page")
            : t("Import {count} pages", { count: count })}
        </button>
      </div>
    </form>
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

const LAYOUT_KEY = "drawit.exercise-layout";

function savedLayout(): ExerciseLayout {
  try {
    const value = localStorage.getItem(LAYOUT_KEY);
    if (EXERCISE_LAYOUTS.some((layout) => layout.id === value))
      return value as ExerciseLayout;
  } catch {}
  return "below";
}

function ExercisesPanel({
  pdf,
  exercises,
  found,
  frame,
  importExercises,
  close,
}: {
  pdf: OpenedPdf;
  exercises: Exercise[];
  // The same ones, as they were found.
  found: Exercise[];
  frame: (id: string, parts: ExercisePart[] | undefined) => void;
  importExercises: (exercises: Exercise[], layout: ExerciseLayout) => void;
  close: () => void;
}) {
  const [selected, setSelected] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const [focusedId, setFocused] = useState(exercises[0].id);
  const focused = exercises.find(({ id }) => id === focusedId) ?? exercises[0];
  const [framing, setFraming] = useState(false);
  const list = useRef<HTMLUListElement>(null);
  const [layout, setLayout] = useState(savedLayout);
  const preview = useExercisePreview(pdf, focused);
  const count = selected.size;
  const tooMany = count > MAX_PDF_IMPORT_PAGES;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!count || tooMany) return;
    try {
      localStorage.setItem(LAYOUT_KEY, layout);
    } catch {}
    importExercises(
      exercises.filter((exercise) => selected.has(exercise.id)),
      layout,
    );
  }

  if (framing) {
    const index = exercises.indexOf(focused);
    return (
      <ExerciseFrame
        pdf={pdf}
        exercise={focused}
        found={found[index].parts}
        change={(parts) => {
          frame(focused.id, parts);
          // Whoever frames an exercise wants it.
          setSelected(new Set(selected).add(focused.id));
        }}
        done={() => {
          setFraming(false);
          requestAnimationFrame(() =>
            list.current?.querySelectorAll("input")[index]?.focus(),
          );
        }}
      />
    );
  }

  return (
    <form
      onSubmit={submit}
      onKeyDown={(event) => {
        const target = event.target as HTMLInputElement;
        if (event.key === "Enter" && target.type === "checkbox") {
          event.preventDefault();
          event.currentTarget.requestSubmit();
        }
      }}
    >
      <div className="exercise-picker">
        <ul
          ref={list}
          className="exercise-list"
          aria-label={t("Exercises found in the PDF")}
        >
          {exercises.map((exercise) => {
            const pages = exercise.parts.map((part) => part.pageNumber);
            return (
              <li
                key={exercise.id}
                data-focused={focused === exercise || undefined}
                onPointerEnter={() => setFocused(exercise.id)}
                onFocus={() => setFocused(exercise.id)}
              >
                <label
                  className="exercise-item"
                  style={{ paddingInlineStart: 10 + exercise.level * 18 }}
                  data-selected={selected.has(exercise.id) || undefined}
                >
                  <input
                    type="checkbox"
                    checked={selected.has(exercise.id)}
                    onChange={() => {
                      const next = new Set(selected);
                      if (next.has(exercise.id)) next.delete(exercise.id);
                      else next.add(exercise.id);
                      setSelected(next);
                    }}
                  />
                  <span className="exercise-title">{exercise.title}</span>
                  <span className="exercise-pages">
                    {pages.length === 1
                      ? `p. ${pages[0]}`
                      : `p. ${pages[0]}–${pages.at(-1)}`}
                  </span>
                </label>
                <IconButton
                  icon="crop"
                  label={t("Adjust the frame of {title}", {
                    title: exercise.title,
                  })}
                  onClick={() => {
                    setFocused(exercise.id);
                    setFraming(true);
                  }}
                />
              </li>
            );
          })}
        </ul>
        <figure className="exercise-preview" aria-live="polite">
          {preview ? (
            <img
              src={preview}
              alt={t("Cropped preview of {title}", { title: focused.title })}
            />
          ) : (
            <span className="exercise-preview-loading">
              {preview === ""
                ? t("This exercise looks empty.")
                : t("Cropping…")}
            </span>
          )}
          <figcaption>{focused.title}</figcaption>
        </figure>
      </div>
      <fieldset className="exercise-layouts">
        <legend>{t("Place each exercise")}</legend>
        {EXERCISE_LAYOUTS.map((option) => (
          <label
            key={option.id}
            data-selected={layout === option.id || undefined}
          >
            <input
              type="radio"
              name="exercise-layout"
              value={option.id}
              checked={layout === option.id}
              onChange={() => setLayout(option.id)}
            />
            <span>
              <strong>{option.label}</strong>
              <small>{option.hint}</small>
            </span>
          </label>
        ))}
      </fieldset>
      <p role="status" className={tooMany ? "pdf-import-error" : undefined}>
        {tooMany
          ? t("Choose up to {MAX_PDF_IMPORT_PAGES} exercises at a time.", {
              MAX_PDF_IMPORT_PAGES: MAX_PDF_IMPORT_PAGES,
            })
          : count
            ? plural(
                count,
                "{count} of {length} exercises selected#one",
                "{count} of {length} exercises selected",
                { length: exercises.length },
              )
            : t("Choose the exercises to import.")}
      </p>
      <div className="clip-actions">
        <button type="button" className="secondary-button" onClick={close}>
          {t("Cancel")}
        </button>
        <button
          type="submit"
          className="primary-button"
          disabled={!count || tooMany}
        >
          {count === 1
            ? t("Import 1 exercise")
            : t("Import {count} exercises", { count: count })}
        </button>
      </div>
    </form>
  );
}

// Crops the focused exercise for the preview and keeps the results while the
// dialog is open. Without anything in its frame, the preview is "".
function useExercisePreview(pdf: OpenedPdf, exercise: Exercise) {
  const cache = useRef(new Map<string, Promise<string>>());
  const urls = useRef(new Set<string>());
  const [shown, setShown] = useState<{ key: string; url: string }>();
  const key = JSON.stringify([exercise.id, exercise.parts]);
  useEffect(() => {
    const created = urls.current;
    return () => {
      for (const url of created) URL.revokeObjectURL(url);
      created.clear();
    };
  }, []);
  useEffect(() => {
    let active = true;
    let job = cache.current.get(key);
    if (!job) {
      job = exercisePreview(pdf.document, exercise)
        .then((url) => {
          urls.current.add(url);
          return url;
        })
        .catch(() => "");
      cache.current.set(key, job);
    }
    void job.then((url) => {
      if (active) setShown({ key, url });
    });
    return () => {
      active = false;
    };
  }, [pdf, exercise, key]);
  return shown?.key === key ? shown.url : undefined;
}
