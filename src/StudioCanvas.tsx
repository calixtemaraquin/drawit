import {
  useStudioAnnotations,
  useStudioView,
  useStudioSelection,
  useStudioBooks,
  useStudioTools,
  useStudioSheets,
} from "./studioContexts";
import { lazy, memo, Suspense } from "react";
import type { CSSProperties } from "react";
import { NoteEditor } from "./SheetNotes";
import { onDemand } from "./onDemand";
import type { LinkTarget } from "./textLinks";
import { SelectionBar } from "./SelectionBar";
import { PdfSearchBar } from "./PdfSearchBar";
import type { usePdfSearch } from "./usePdfSearch";
import { PdfTextSelection } from "./PdfTextSelection";
import { AlignmentOverlay } from "./AlignmentOverlay";
import { TableCellEditor } from "./TableCellEditor";
import type { StudioScreen } from "./studioControls";
import type { GeometryTool } from "./geometry";
import type { DrawingPage } from "./project";
import { definitions } from "./commands";
import { t } from "./i18n";

const SignatureDialog = onDemand(() =>
  import("./SignatureDialog").then((file) => file.SignatureDialog),
);
// Nobody asked for it to open: if it does not load, the sheet goes without.
const SheetObjects = lazy(() =>
  import("./SheetObjects").then(
    (file) => ({ default: file.SheetObjects }),
    () => ({ default: () => null }),
  ),
);
const GeometryTools = onDemand(() =>
  import("./GeometryTools").then((file) => file.GeometryTools),
);
const hints = ["pencil", "eraser", "select", "undo", "insert-menu"];

export const StudioCanvas = memo(function StudioCanvas({
  screen,
  currentPage,
  grid,
  uiHidden,
  search,
  shortcut,
  openLink,
  geometry,
  closeGeometry,
}: {
  screen: StudioScreen;
  currentPage?: DrawingPage;
  grid: boolean;
  uiHidden: boolean;
  search: ReturnType<typeof usePdfSearch>;
  shortcut: (id: string) => string;
  openLink: (link: LinkTarget) => void;
  geometry: { tool: GeometryTool; at: { x: number; y: number } } | null;
  closeGeometry: () => void;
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
            <h2>{t("Start with an exercise")}</h2>
            <p>
              {t(
                "The + button imports it from a PDF or a photo. You can also just write.",
              )}
            </p>
            <ul aria-label={t("Drawing shortcuts")}>
              {hints.map((id) => (
                <li key={id}>
                  <kbd>{shortcut(id) || t("Unassigned")}</kbd>
                  <span>
                    {definitions.find((item) => item.id === id)?.label}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      {screen === "book" && !bookState.loading && !uiHidden && (
        <Suspense fallback={null}>
          <SheetObjects />
        </Suspense>
      )}
      {geometry && currentPage && (
        <Suspense fallback={null}>
          <GeometryTools
            key={`${geometry.tool} ${geometry.at.x} ${geometry.at.y}`}
            {...geometry}
            // The long side of a sheet stands for the 29.7 cm of an A4 page.
            cm={Math.max(currentPage.width, currentPage.height) / 29.7}
            close={closeGeometry}
          />
        </Suspense>
      )}
      {screen === "book" && !bookState.loading && !uiHidden && (
        <SelectionBar openLink={openLink} />
      )}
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
        <Suspense fallback={null}>
          <SignatureDialog
            close={() => annotations.setSignatureOpen(false)}
            save={annotations.saveSignature}
          />
        </Suspense>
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
