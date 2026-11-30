import {
  useStudioAnnotations,
  useStudioView,
  useStudioSelection,
  useStudioBooks,
  useStudioTools,
  useStudioSheets,
} from "./studioContexts";
import { memo } from "react";
import { SheetStart } from "./SheetStart";
import type { CSSProperties } from "react";
import { NoteEditor, SheetNotes } from "./SheetNotes";
import { SignatureDialog } from "./SignatureDialog";
import { PdfSearchBar } from "./PdfSearchBar";
import type { usePdfSearch } from "./usePdfSearch";
import { PdfTextSelection } from "./PdfTextSelection";
import { AlignmentOverlay } from "./AlignmentOverlay";
import { TableCellEditor } from "./TableCellEditor";
import { Icon } from "./icons";
import { IconButton, type StudioScreen } from "./studioControls";
import type { DrawingPage } from "./project";
import { t } from "./i18n";

export const StudioCanvas = memo(function StudioCanvas({
  screen,
  currentPage,
  grid,
  uiHidden,
  openImport,
  openClipSource,
  search,
  shortcut,
  findLabel,
}: {
  screen: StudioScreen;
  currentPage?: DrawingPage;
  grid: boolean;
  uiHidden: boolean;
  openImport: () => void;
  openClipSource?: () => void;
  search: ReturnType<typeof usePdfSearch>;
  findLabel: string;
  shortcut: (id: string) => string;
}) {
  const annotations = useStudioAnnotations();
  const viewport = useStudioView();
  const selection = useStudioSelection();
  const bookState = useStudioBooks();
  const tools = useStudioTools();
  const sheets = useStudioSheets();
  const hit = search.highlight;
  const gridSpacing = viewport.alignment.options.gridSize * viewport.view.zoom;
  const empty =
    !selection.objects.length && !currentPage?.document && !bookState.loading;
  return (
    <main
      className="workspace"
      aria-label={t("Drawing sheet")}
      aria-busy={bookState.loading}
      inert={screen !== "book"}
    >
      <div className="workspace-caption">
        <span>
          <Icon name={currentPage?.document ? "page" : "pencil"} size={18} />
          <span>{currentPage?.name}</span>
        </span>
        <div className="sheet-caption-actions">
          <SheetNotes />
          {openClipSource && (
            <IconButton
              icon="page"
              label={t("Open clip source")}
              onClick={openClipSource}
              disabled={bookState.loading}
            />
          )}
          {currentPage?.document && (
            <div className="pdf-sheet-actions">
              <span>{t("PDF background is locked")}</span>
              <IconButton
                icon="search"
                label={findLabel}
                onClick={search.show}
                active={search.open}
              />
            </div>
          )}
          <IconButton
            icon="trash"
            label={
              shortcut("delete-sheet")
                ? `${t("Delete this sheet")} (${shortcut("delete-sheet")})`
                : t("Delete this sheet")
            }
            onClick={() => sheets.deletePage()}
            disabled={bookState.loading}
          />
        </div>
      </div>
      <div
        className={`sheet-surface ${grid ? "paper-grid" : ""} ${viewport.pageMotion ? `motion-${viewport.pageMotion}` : ""} ${bookState.loading ? "sheet-busy" : ""}`}
        ref={viewport.stageEl}
        style={
          grid
            ? ({
                backgroundSize: `${gridSpacing}px ${gridSpacing}px`,
                backgroundPosition: `${viewport.view.x}px ${viewport.view.y}px`,
                "--grid-offset": `${-gridSpacing / 2}px`,
              } as CSSProperties)
            : undefined
        }
      >
        <canvas ref={viewport.canvasEl} aria-label={t("Drawing canvas")} />
        {screen === "book" &&
          !bookState.loading &&
          selection.tableCellEditor && (
            <TableCellEditor
              key={selection.tableCellEditor.target.index}
              editor={selection.tableCellEditor}
              view={viewport.view}
              finish={selection.editTableCell}
            />
          )}
        {currentPage?.document && (
          <div
            className="document-boundary"
            aria-hidden="true"
            style={{
              left: viewport.view.x,
              top: viewport.view.y,
              width: currentPage.width * viewport.view.zoom,
              height: currentPage.height * viewport.view.zoom,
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
              transform: `translate(${viewport.view.x}px, ${viewport.view.y}px) scale(${viewport.view.zoom * hit.scaleX}, ${viewport.view.zoom * hit.scaleY}) translate(${hit.x}px, ${hit.y}px) rotate(${hit.angle}rad)`,
            }}
          />
        )}
        {screen === "book" &&
          tools.tool === "text-select" &&
          viewport.pdfText?.runs.some(({ text }) => text.trim()) && (
            <PdfTextSelection text={viewport.pdfText} view={viewport.view} />
          )}
        <div ref={viewport.cursorEl} className="eraser-cursor" />
        <AlignmentOverlay
          sheet={sheets.activePage}
          guides={currentPage?.guides ?? []}
          alignment={viewport.alignment}
          view={viewport.view}
          hidden={screen !== "book" || uiHidden || bookState.loading}
        />
        {empty && !uiHidden && (
          <div className="empty-canvas">
            <SheetStart
              shortcut={shortcut}
              newSheet={sheets.addPage}
              openImport={openImport}
            />
          </div>
        )}
      </div>
      {screen === "book" && annotations.note && !bookState.loading && (
        <NoteEditor
          key={
            annotations.note.id ||
            `${annotations.note.point.x},${annotations.note.point.y}`
          }
          note={annotations.note}
        />
      )}
      {screen === "book" && annotations.signatureOpen && (
        <SignatureDialog
          close={() => annotations.setSignatureOpen(false)}
          save={annotations.saveSignature}
        />
      )}
      {search.open && (
        <PdfSearchBar search={search} loading={bookState.loading} />
      )}
      {bookState.loading && (
        <div className="operation-overlay" role="status">
          <span className="spinner" />
          <span>{viewport.operation || t("Loading sheet…")}</span>
        </div>
      )}
    </main>
  );
});
