import { useStudioSelection } from "./studioContexts";
import { memo } from "react";
import type { RefObject } from "react";
import { definitions } from "./commands";
import { IconButton, type Setter } from "./studioControls";
import { t } from "./i18n";
import { TABLE_CELL_LIMIT } from "./tableCells";

export const StudioDialogs = memo(function StudioDialogs({
  tableEditorOpen,
  setTableEditorOpen,
  tableDraft,
  setTableDraft,
  tableDialog,
  help,
  setHelp,
  helpDialog,
  shortcut,
}: {
  tableEditorOpen: boolean;
  setTableEditorOpen: Setter<boolean>;
  tableDraft: string[];
  setTableDraft: Setter<string[]>;
  tableDialog: RefObject<HTMLDialogElement | null>;
  help: boolean;
  setHelp: Setter<boolean>;
  helpDialog: RefObject<HTMLDialogElement | null>;
  shortcut: (id: string) => string;
}) {
  const selection = useStudioSelection();
  return (
    <>
      {tableEditorOpen && selection.selectedTable && (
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
              <span className="dialog-eyebrow">{t("Selected table")}</span>
              <h2 id="table-editor-title">{t("Edit cells")}</h2>
            </div>
            <IconButton
              icon="close"
              label={t("Close table editor")}
              onClick={() => setTableEditorOpen(false)}
            />
          </div>
          <p className="dialog-intro">{t("Text moves with the table.")}</p>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              selection.updateTableCells(tableDraft);
              setTableEditorOpen(false);
            }}
          >
            <div className="cell-editor-scroll">
              <div
                className="cell-editor-grid"
                style={{
                  gridTemplateColumns: `repeat(${selection.selectedTable.columns}, minmax(120px, 1fr))`,
                }}
              >
                {tableDraft.map((value, index) => {
                  const row =
                    Math.floor(index / selection.selectedTable!.columns) + 1;
                  const column = (index % selection.selectedTable!.columns) + 1;
                  return (
                    <label key={index}>
                      <span>
                        {t("Row")} {row} {t("· Column")} {column}
                      </span>
                      <textarea
                        value={value}
                        rows={2}
                        maxLength={TABLE_CELL_LIMIT}
                        onChange={(event) =>
                          setTableDraft((current) =>
                            current.map((cell, i) =>
                              i === index ? event.target.value : cell,
                            ),
                          )
                        }
                        aria-label={t("Row {row}, column {column}", {
                          row: row,
                          column: column,
                        })}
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
                {t("Cancel")}
              </button>
              <button className="primary-button">{t("Apply")}</button>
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
            <h2 id="help-title">{t("Keyboard shortcuts")}</h2>
            <IconButton
              icon="close"
              label={t("Close help")}
              onClick={() => setHelp(false)}
            />
          </div>
          <div className="shortcut-list">
            {[
              ...definitions.flatMap(({ id, label }) =>
                shortcut(id) ? [[label, shortcut(id)]] : [],
              ),
              ["Constrain line to 15° increments", "Shift"],
            ].map(([label, key]) => (
              <div key={label}>
                <span>{label}</span>
                <kbd>{key}</kbd>
              </div>
            ))}
          </div>
          <p className="help-note">
            {t(
              "On Mac, use ⌘ in place of Ctrl. PDF export preserves the original pages when available. Export a Drawit file to keep annotations editable.",
            )}
          </p>
          <button
            className="primary-button full-width"
            onClick={() => setHelp(false)}
          >
            {t("Done")}
          </button>
        </dialog>
      )}
    </>
  );
});
