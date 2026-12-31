import { useEffect, useRef, useState } from "react";
import { CropFields, CropFrame } from "./CropFrame";
import { renderPdfPreview, type OpenedPdf } from "./documents";
import {
  inkBounds,
  type Exercise,
  type ExercisePart,
} from "./exerciseDetection";
import { trimRegion, type ClipRegion } from "./pdfClip";
import { t } from "./i18n";

// Moves the frame of one exercise, page by page. `found` is what the detection
// framed, over the whole width of the page.
export function ExerciseFrame({
  pdf,
  exercise,
  found,
  change,
  done,
}: {
  pdf: OpenedPdf;
  exercise: Exercise;
  found: ExercisePart[];
  change: (parts: ExercisePart[] | undefined) => void;
  done: () => void;
}) {
  const title = useRef<HTMLHeadingElement>(null);
  const [index, setIndex] = useState(0);
  const { parts } = exercise;
  const part = parts[index];
  useEffect(() => title.current?.focus(), []);
  return (
    <div
      className="exercise-frame"
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        // Back to the list: the dialog stays open.
        event.preventDefault();
        done();
      }}
    >
      <h3 ref={title} tabIndex={-1}>
        {t("Frame of {title}", { title: exercise.title })}
      </h3>
      {parts.length > 1 && (
        <div className="frame-pages" role="group" aria-label={t("Pages")}>
          {parts.map(({ pageNumber }, at) => (
            <button
              key={pageNumber}
              type="button"
              aria-pressed={at === index}
              onClick={() => setIndex(at)}
            >
              {t("Page {pageNumber}", { pageNumber })}
            </button>
          ))}
        </div>
      )}
      <FramedPage
        key={part.pageNumber}
        pdf={pdf}
        pageNumber={part.pageNumber}
        found={found[index].region}
        region={part === found[index] ? undefined : part.region}
        change={(region) =>
          change(
            parts.map((item) => (item === part ? { ...item, region } : item)),
          )
        }
      />
      <div className="clip-actions">
        <button
          type="button"
          className="secondary-button"
          disabled={parts === found}
          onClick={() => change(undefined)}
        >
          {t("Restore the frame")}
        </button>
        <button type="button" className="primary-button" onClick={done}>
          {t("Done")}
        </button>
      </div>
    </div>
  );
}

function FramedPage({
  pdf,
  pageNumber,
  found,
  region,
  change,
}: {
  pdf: OpenedPdf;
  pageNumber: number;
  found: ClipRegion;
  region?: ClipRegion;
  change: (region: ClipRegion) => void;
}) {
  const [url, setUrl] = useState<string>();
  const [failed, setFailed] = useState(false);
  const [size, setSize] = useState({ width: 0, height: 0 });
  // What the import keeps of the found frame: its content.
  const [content, setContent] = useState<ClipRegion>();
  useEffect(() => {
    const controller = new AbortController();
    let created: string | undefined;
    renderPdfPreview(pdf, pageNumber, 1400, controller.signal)
      .then((picture) => {
        if (controller.signal.aborted) return;
        created = URL.createObjectURL(picture);
        setUrl(created);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => {
      controller.abort();
      if (created) URL.revokeObjectURL(created);
    };
  }, [pdf, pageNumber]);
  const shown = region ?? content;
  return (
    <>
      <div className="clip-stage">
        {url ? (
          <div className="crop-page">
            <img
              src={url}
              alt={t("Page {pageNumber}", { pageNumber })}
              draggable={false}
              onLoad={({ currentTarget: image }) => {
                setSize({
                  width: image.naturalWidth,
                  height: image.naturalHeight,
                });
                setContent(trimRegion(image, found, inkBounds));
              }}
            />
            {shown && <CropFrame region={shown} change={change} />}
          </div>
        ) : (
          <span role="status">
            {failed ? t("Could not open the PDF preview.") : t("Loading page…")}
          </span>
        )}
        {url && shown && <FramedContent {...{ url, size, region: shown }} />}
      </div>
      <CropFields region={shown} change={change} disabled={!shown} />
    </>
  );
}

// The page is too small to read: this is what the frame keeps, larger. The
// inner picture stops at the edges of the frame.
function FramedContent({
  url,
  size,
  region,
}: {
  url: string;
  size: { width: number; height: number };
  region: ClipRegion;
}) {
  const width = region.width * size.width;
  const height = region.height * size.height;
  return (
    <svg
      className="frame-content"
      aria-hidden="true"
      viewBox={`0 0 ${width} ${height}`}
    >
      <svg width={width} height={height}>
        <image
          href={url}
          x={-region.x * size.width}
          y={-region.y * size.height}
          {...size}
        />
      </svg>
    </svg>
  );
}
