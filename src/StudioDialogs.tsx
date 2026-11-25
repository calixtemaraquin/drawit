import type { RefObject } from "react";
import { IconButton, type Setter, type StudioDrawing } from "./studioControls";

export function StudioDialogs({
  d,
  tableEditorOpen,
  setTableEditorOpen,
  tableDraft,
  setTableDraft,
  tableDialog,
  help,
  setHelp,
  helpDialog,
}: {
  d: StudioDrawing;
  tableEditorOpen: boolean;
  setTableEditorOpen: Setter<boolean>;
  tableDraft: string[];
  setTableDraft: Setter<string[]>;
  tableDialog: RefObject<HTMLDialogElement | null>;
  help: boolean;
  setHelp: Setter<boolean>;
  helpDialog: RefObject<HTMLDialogElement | null>;
}) {
  return (
    <>
      {tableEditorOpen && d.selectedTable && (
        <dialog
          ref={tableDialog}
          className="table-dialog"
          aria-labelledby="table-editor-title"
          onCancel={() => setTableEditorOpen(false)}
          onClick={(event) => {
            if (event.target === event.currentTarget) setTableEditorOpen(false);
          }}
        >
          <div className="dialog-heading">
            <div>
              <span className="dialog-eyebrow">Selected table</span>
              <h2 id="table-editor-title">Edit cells</h2>
            </div>
            <IconButton
              icon="close"
              label="Close table editor"
              onClick={() => setTableEditorOpen(false)}
            />
          </div>
          <p className="dialog-intro">Text moves with the table.</p>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              d.updateTableCells(tableDraft);
              setTableEditorOpen(false);
            }}
          >
            <div className="cell-editor-scroll">
              <div
                className="cell-editor-grid"
                style={{
                  gridTemplateColumns: `repeat(${d.selectedTable.columns}, minmax(120px, 1fr))`,
                }}
              >
                {tableDraft.map((value, index) => {
                  const row = Math.floor(index / d.selectedTable!.columns) + 1;
                  const column = (index % d.selectedTable!.columns) + 1;
                  return (
                    <label key={index}>
                      <span>
                        Row {row} · Column {column}
                      </span>
                      <input
                        value={value}
                        maxLength={80}
                        onChange={(event) =>
                          setTableDraft((current) =>
                            current.map((cell, i) =>
                              i === index ? event.target.value : cell,
                            ),
                          )
                        }
                        aria-label={`Row ${row}, column ${column}`}
                      />
                    </label>
                  );
                })}
              </div>
            </div>
            <div className="dialog-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setTableEditorOpen(false)}
              >
                Cancel
              </button>
              <button className="primary-button">Apply</button>
            </div>
          </form>
        </dialog>
      )}
      {help && (
        <dialog
          ref={helpDialog}
          className="help-dialog"
          aria-labelledby="help-title"
          onCancel={() => setHelp(false)}
          onClick={(e) => {
            if (e.target === e.currentTarget) setHelp(false);
          }}
        >
          <div className="help-heading">
            <h2 id="help-title">Keyboard shortcuts</h2>
            <IconButton
              icon="close"
              label="Close help"
              onClick={() => setHelp(false)}
            />
          </div>
          <div className="shortcut-list">
            {[
              ["Pencil / Eraser / Highlighter", "B / E / M"],
              ["Select PDF text", "S"],
              ["Group / Ungroup", "Ctrl+G / Ctrl+Shift+G"],
              ["Copy / Cut / Paste", "Ctrl+C / Ctrl+X / Ctrl+V"],
              ["Move sheet", "Alt+Shift+↑ / ↓"],
              ["Eyedropper", "I"],
              ["Tool presets", "1–9"],
              ["Line / Arrow", "L / A"],
              ["Constrain line to 15° increments", "Shift"],
              ["Find in PDF book", "Ctrl+F"],
              ["Select / Pan", "V / H"],
              ["Rectangle / Ellipse / Text", "R / O / T"],
              ["Undo / redo", "Ctrl Z / Ctrl Shift Z"],
              ["Eraser size", "[ / ]"],
              ["New sheet", "Ctrl Enter"],
              ["Previous / next sheet", "Alt ↑ / Alt ↓"],
              ["Delete sheet", "Ctrl Shift Backspace"],
              ["Pan / reset view", "Space / 0"],
              ["Toggle tools from the canvas", "Tab"],
              ["Duplicate / download book file", "Ctrl D / Ctrl S"],
            ].map(([label, key]) => (
              <div key={label}>
                <span>{label}</span>
                <kbd>{key}</kbd>
              </div>
            ))}
          </div>
          <p className="help-note">
            On Mac, use ⌘ in place of Ctrl. PDF export preserves the original
            pages when available. Export a Drawit file to keep annotations
            editable.
          </p>
          <button
            className="primary-button full-width"
            onClick={() => setHelp(false)}
          >
            Done
          </button>
        </dialog>
      )}
    </>
  );
}
