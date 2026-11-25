import type { CSSProperties } from "react";
import { NoteEditor, SheetNotes } from "./SheetNotes";
import { SignatureDialog } from "./SignatureDialog";
import { PdfSearchBar } from "./PdfSearchBar";
import type { usePdfSearch } from "./usePdfSearch";
import { PdfTextSelection } from "./PdfTextSelection";
import { AlignmentOverlay } from "./AlignmentOverlay";
import { Icon } from "./icons";
import {
  IconButton,
  type StudioDrawing,
  type StudioScreen,
} from "./studioControls";
import type { DrawingPage } from "./project";

export function StudioCanvas({
  d,
  screen,
  currentPage,
  grid,
  uiHidden,
  openImport,
  search,
  findLabel,
}: {
  d: StudioDrawing;
  screen: StudioScreen;
  currentPage?: DrawingPage;
  grid: boolean;
  uiHidden: boolean;
  openImport: () => void;
  search: ReturnType<typeof usePdfSearch>;
  findLabel: string;
}) {
  const hit = search.highlight;
  const gridSpacing = d.alignment.options.gridSize * d.view.zoom;
  const empty = !d.objects.length && !currentPage?.document && !d.loading;
  return (
    <main
      className="workspace"
      aria-label="Drawing sheet"
      aria-busy={d.loading}
      inert={screen !== "book"}
    >
      <div className="workspace-caption">
        <span>
          <Icon name={currentPage?.document ? "page" : "pencil"} size={18} />
          {currentPage?.name}
        </span>
        <div className="sheet-caption-actions">
          <SheetNotes d={d} />
          {currentPage?.document && (
            <div className="pdf-sheet-actions">
              <span>PDF background is locked</span>
              <IconButton
                icon="search"
                label={findLabel}
                onClick={search.show}
                active={search.open}
              />
            </div>
          )}
        </div>
      </div>
      <div
        className={`sheet-surface ${grid ? "paper-grid" : ""} ${d.pageMotion ? `motion-${d.pageMotion}` : ""} ${d.loading ? "sheet-busy" : ""}`}
        ref={d.stageEl}
        style={
          grid
            ? ({
                backgroundSize: `${gridSpacing}px ${gridSpacing}px`,
                backgroundPosition: `${d.view.x}px ${d.view.y}px`,
                "--grid-offset": `${-gridSpacing / 2}px`,
              } as CSSProperties)
            : undefined
        }
      >
        <canvas ref={d.canvasEl} aria-label="Drawing canvas" />
        {currentPage?.document && (
          <div
            className="document-boundary"
            style={{
              left: d.view.x,
              top: d.view.y,
              width: currentPage.width * d.view.zoom,
              height: currentPage.height * d.view.zoom,
            }}
          />
        )}
        {hit && (
          <div
            className="pdf-search-highlight"
            aria-hidden="true"
            style={{
              width: hit.width,
              height: hit.height,
              transform: `translate(${d.view.x}px, ${d.view.y}px) scale(${d.view.zoom * hit.scaleX}, ${d.view.zoom * hit.scaleY}) translate(${hit.x}px, ${hit.y}px) rotate(${hit.angle}rad)`,
            }}
          />
        )}
        {screen === "book" &&
          d.tool === "text-select" &&
          d.pdfText?.runs.some(({ text }) => text.trim()) && (
            <PdfTextSelection text={d.pdfText} view={d.view} />
          )}
        <div ref={d.cursorEl} className="eraser-cursor" />
        <AlignmentOverlay
          sheet={d.activePage}
          guides={currentPage?.guides ?? []}
          alignment={d.alignment}
          view={d.view}
          hidden={screen !== "book" || uiHidden || d.loading}
        />
        {empty && !uiHidden && (
          <div className="empty-canvas">
            <div className="empty-doodle">
              <svg
                width="96"
                height="64"
                viewBox="0 0 96 64"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M8 48C24 52 20 9 41 17S39 56 60 43 69 12 87 20"
                  stroke="#a7b6e7"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                <path
                  d="m77 9 10 11-14 2"
                  stroke="#a7b6e7"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <h2>Start drawing</h2>
            <div className="empty-actions">
              <button onClick={openImport}>
                <Icon name="import" size={18} />
                Annotate a file
              </button>
              <button onClick={() => void d.createExample()}>
                Open sample sheet
                <Icon name="right" size={18} />
              </button>
            </div>
          </div>
        )}
      </div>
      {screen === "book" && d.annotations.note && !d.loading && (
        <NoteEditor
          key={
            d.annotations.note.id ||
            `${d.annotations.note.point.x},${d.annotations.note.point.y}`
          }
          d={d}
          note={d.annotations.note}
        />
      )}
      {screen === "book" && d.annotations.signatureOpen && (
        <SignatureDialog
          close={() => d.annotations.setSignatureOpen(false)}
          save={d.annotations.saveSignature}
        />
      )}
      {search.open && <PdfSearchBar search={search} loading={d.loading} />}
      {d.loading && (
        <div className="operation-overlay" role="status">
          <span className="spinner" />
          <span>{d.operation || "Loading sheet…"}</span>
        </div>
      )}
    </main>
  );
}
