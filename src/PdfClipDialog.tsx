import { useEffect, useRef, useState, type PointerEvent } from "react";
import { CommandDialog } from "./CommandDialogs";
import {
  clipRegion,
  cropPdfImage,
  renderPdfRegion,
  trimRegion,
  type ClipPoint,
  type ClipRegion,
  type PdfClipSource,
} from "./pdfClip";
import type { DrawingPage } from "./project";
import { inkBounds } from "./exerciseDetection";
import { exerciseName } from "./exerciseHeading";
import { exercisesInSource } from "./pdfExercises";
import "./pdf-clip.css";
import { boxOf, pointerOf } from "./mobileLayout";
import { t } from "./i18n";

type InsertClip = (
  file: File,
  source: PdfClipSource,
  size: { width: number; height: number },
) => Promise<boolean>;

export function PdfClipDialog({
  pages,
  activePage,
  insert,
  openImport,
  close,
}: {
  pages: DrawingPage[];
  activePage: string;
  insert: InsertClip;
  openImport: () => void;
  close: () => void;
}) {
  const sources = pages.filter((page) => page.document);
  const [sourceId, setSourceId] = useState(activePage);
  const [inserting, setInserting] = useState(false);
  const source = sources.find((page) => page.id === sourceId) ?? sources[0];
  return (
    <CommandDialog
      id="pdf-clip-title"
      title={t("Clip from PDF")}
      close={() => {
        if (!inserting) close();
      }}
    >
      {source ? (
        <>
          <label className="clip-source">
            {t("Source sheet")}
            <select
              value={source.id}
              onChange={(event) => setSourceId(event.currentTarget.value)}
              disabled={inserting}
            >
              {sources.map((page) => (
                <option key={page.id} value={page.id}>
                  {page.name}
                </option>
              ))}
            </select>
          </label>
          <ClipPreview
            key={source.id}
            {...{ source, insert, inserting, setInserting, close }}
          />
        </>
      ) : (
        <>
          <p>{t("Import a PDF into this book to select an excerpt.")}</p>
          <button
            type="button"
            className="primary-button"
            onClick={() => {
              close();
              openImport();
            }}
          >
            {t("Import a file")}
          </button>
        </>
      )}
    </CommandDialog>
  );
}

const wholePage = { x: 0, y: 0, width: 1, height: 1 };
const fields = [
  ["x", "Left"],
  ["y", "Top"],
  ["width", "Width"],
  ["height", "Height"],
] as const;
const clamp = (value: number) => Math.max(0, Math.min(1, value));

function ClipPreview({
  source,
  insert,
  inserting,
  setInserting,
  close,
}: {
  source: DrawingPage;
  insert: InsertClip;
  inserting: boolean;
  setInserting: (inserting: boolean) => void;
  close: () => void;
}) {
  const image = useRef<HTMLImageElement>(null);
  const drag = useRef<{ id: number; start: ClipPoint }>(undefined);
  const [region, setRegion] = useState<ClipRegion>();
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [exercises, setExercises] = useState<
    { id: string; title: string; region: ClipRegion }[]
  >([]);
  const original = source.document?.original?.src;
  const pageNumber = source.document?.pageNumber;
  useEffect(() => {
    if (!original || !pageNumber) return;
    let active = true;
    void exercisesInSource(original).then((found) => {
      if (!active) return;
      setExercises(
        found.flatMap((exercise) =>
          exercise.parts
            .filter((part) => part.pageNumber === pageNumber)
            .map((part) => ({
              id: exercise.id,
              title: exercise.title,
              region: part.region,
            })),
        ),
      );
    });
    return () => {
      active = false;
    };
  }, [original, pageNumber]);
  const canInsert =
    ready && region && region.width > 0 && region.height > 0 && !inserting;

  function position(event: PointerEvent<HTMLDivElement>) {
    const bounds = boxOf(event.currentTarget);
    const { x, y } = pointerOf(event);
    return {
      x: clamp((x - bounds.x) / bounds.width),
      y: clamp((y - bounds.y) / bounds.height),
    };
  }

  function adjust(key: keyof ClipRegion, percent: number) {
    if (!Number.isFinite(percent)) return;
    const next = { ...(region ?? wholePage), [key]: clamp(percent / 100) };
    next.width = Math.min(next.width, 1 - next.x);
    next.height = Math.min(next.height, 1 - next.y);
    setRegion(next);
  }

  async function insertRegion() {
    const preview = image.current;
    if (!canInsert || !preview) return;
    setInserting(true);
    setError("");
    try {
      const original = source.document?.original;
      const png = original
        ? await renderPdfRegion(
            original.src,
            source.document!.pageNumber,
            region,
          ).catch(() => cropPdfImage(preview, region))
        : await cropPdfImage(preview, region);
      // Keep the size the clip had in the sheet preview; the extra pixels only
      // add sharpness when zooming or exporting.
      const size = {
        width: region.width * preview.naturalWidth,
        height: region.height * preview.naturalHeight,
      };
      if (
        !(await insert(
          new File([png], `${source.name} — clip.png`, { type: "image/png" }),
          { sheetId: source.id, region },
          size,
        ))
      ) {
        throw new Error(t("Could not insert the clip."));
      }
      close();
    } catch {
      setError(t("Could not insert the clip. Try selecting the area again."));
    } finally {
      setInserting(false);
    }
  }

  return (
    <>
      <p>
        {t(
          "Drag a rectangle around the part you want to insert, or click two opposite corners.",
        )}
      </p>
      {exercises.length > 0 && (
        <div
          className="clip-exercises"
          role="group"
          aria-label={t("Exercises on this page")}
        >
          <span>{t("Exercises on this page")}</span>
          {exercises.map((exercise) => (
            <button
              key={exercise.id}
              type="button"
              className="clip-exercise"
              title={exercise.title}
              disabled={!ready || inserting}
              onClick={() => {
                if (image.current)
                  setRegion(
                    trimRegion(image.current, exercise.region, inkBounds),
                  );
              }}
            >
              {exerciseName(exercise.title)}
            </button>
          ))}
        </div>
      )}
      <div className="clip-stage">
        <div
          className="clip-preview"
          onPointerDown={(event) => {
            if (!ready || inserting || drag.current || event.button !== 0)
              return;
            event.currentTarget.setPointerCapture(event.pointerId);
            const point = position(event);
            // A first click left a corner, this press is the opposite one.
            const start =
              region && region.width < 0.01 && region.height < 0.01
                ? { x: region.x, y: region.y }
                : point;
            drag.current = { id: event.pointerId, start };
            setRegion(clipRegion(start, point));
          }}
          onPointerMove={(event) => {
            if (drag.current?.id === event.pointerId) {
              setRegion(clipRegion(drag.current.start, position(event)));
            }
          }}
          onPointerUp={(event) => {
            if (drag.current?.id !== event.pointerId) return;
            setRegion(clipRegion(drag.current.start, position(event)));
            drag.current = undefined;
          }}
          onLostPointerCapture={(event) => {
            if (drag.current?.id !== event.pointerId) return;
            drag.current = undefined;
            setRegion(undefined);
          }}
        >
          <img
            ref={image}
            src={source.document?.src}
            alt={t("PDF preview of {name}", { name: source.name })}
            draggable={false}
            onLoad={() => setReady(true)}
            onError={() => setError(t("Could not open the PDF preview."))}
          />
          {region && (
            <span
              aria-hidden="true"
              className="clip-region"
              style={{
                left: `${region.x * 100}%`,
                top: `${region.y * 100}%`,
                width: `${region.width * 100}%`,
                height: `${region.height * 100}%`,
              }}
            />
          )}
        </div>
      </div>
      <details className="clip-adjust">
        <summary>{t("Adjust crop")}</summary>
        <div>
          {fields.map(([key, label]) => (
            <label key={key}>
              {t("{label} (%)", { label: t(label) })}
              <input
                type="number"
                min="0"
                max="100"
                step="any"
                value={Math.round((region ?? wholePage)[key] * 1000) / 10}
                disabled={!ready || inserting}
                onChange={(event) =>
                  adjust(key, event.currentTarget.valueAsNumber)
                }
              />
            </label>
          ))}
        </div>
      </details>
      {error && <p role="alert">{error}</p>}
      <div className="clip-actions">
        <button
          type="button"
          className="secondary-button"
          disabled={!ready || inserting}
          onClick={() => setRegion(wholePage)}
        >
          {t("Select entire page")}
        </button>
        <button
          type="button"
          className="primary-button"
          disabled={!canInsert}
          onClick={() => void insertRegion()}
        >
          {inserting ? t("Inserting…") : t("Insert clip")}
        </button>
      </div>
    </>
  );
}
