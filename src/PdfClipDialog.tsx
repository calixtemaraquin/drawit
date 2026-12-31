import { useEffect, useRef, useState, type PointerEvent } from "react";
import { CommandDialog } from "./CommandDialogs";
import { CropFields, CropFrame } from "./CropFrame";
import { WHOLE_PAGE } from "./cropRegion";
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

  // A first click left a corner: the opposite one is still to come.
  const cornerOnly = !!region && region.width < 0.01 && region.height < 0.01;

  function position(event: PointerEvent<HTMLDivElement>) {
    const bounds = boxOf(event.currentTarget);
    const { x, y } = pointerOf(event);
    return {
      x: clamp((x - bounds.x) / bounds.width),
      y: clamp((y - bounds.y) / bounds.height),
    };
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
          className="clip-preview crop-page"
          onPointerDown={(event) => {
            if (!ready || inserting || drag.current || event.button !== 0)
              return;
            event.currentTarget.setPointerCapture(event.pointerId);
            const point = position(event);
            const start = cornerOnly ? { x: region.x, y: region.y } : point;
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
            <CropFrame
              region={region}
              change={setRegion}
              disabled={!ready || inserting || cornerOnly}
            />
          )}
        </div>
      </div>
      <CropFields
        region={region}
        change={setRegion}
        disabled={!ready || inserting}
      />
      {error && <p role="alert">{error}</p>}
      <div className="clip-actions">
        <button
          type="button"
          className="secondary-button"
          disabled={!ready || inserting}
          onClick={() => setRegion(WHOLE_PAGE)}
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
