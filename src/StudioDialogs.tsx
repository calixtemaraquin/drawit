import { useStudioSelection } from "./studioContexts";
import { memo } from "react";
import type { RefObject } from "react";
import { ANNOTATION_CONTROLS, TOOLS, definitions } from "./commands";
import { IconButton, type Setter } from "./studioControls";
import { t } from "./i18n";
import { TABLE_CELL_LIMIT } from "./tableCells";

const HELP_SECTIONS: [string, string[]][] = [
  [
    t("Tools"),
    [...TOOLS.map(({ id }) => id), "smaller-eraser", "larger-eraser"],
  ],
  [t("Annotations"), ANNOTATION_CONTROLS.map(({ id }) => id)],
  [
    t("Insertion"),
    [
      ...["insert-menu", "equation", "table", "table-cell", "figure", "curve"],
      "code",
    ],
  ],
  [
    t("Editing"),
    [
      ...["undo", "redo", "copy", "cut", "paste", "duplicate", "delete"],
      ...["group", "ungroup", "deselect"],
    ],
  ],
  [
    t("Sheets"),
    [
      ...["new-sheet", "previous-sheet", "next-sheet", "move-up", "move-down"],
      ...["delete-sheet", "duplicate-sheet", "rename-sheet", "restore-sheet"],
      "sheets",
    ],
  ],
  [
    t("View"),
    [
      ...["pan", "fit", "zoom-in", "zoom-out", "grid", "snap-grid"],
      ...["show-rulers", "controls", "tool-settings", "fullscreen"],
    ],
  ],
  [
    t("Presentation"),
    ["presentation", "presentation-laser", "presentation-ink"],
  ],
  [
    t("Book and commands"),
    ["palette", "find", "book", "import", "settings", "library", "help"],
  ],
];

function helpSections(shortcut: (id: string) => string) {
  const row = ({ id, label }: { id: string; label: string }) => ({
    label,
    keys: shortcut(id),
  });
  const byId = new Map(definitions.map((item) => [item.id, item]));
  const presets = definitions.filter(({ id }) => id.startsWith("preset-"));
  const presetsAsDefault = presets.every(({ id, key }) => shortcut(id) === key);
  const listed = new Set(HELP_SECTIONS.flatMap(([, ids]) => ids));
  const sections = HELP_SECTIONS.map(([title, ids]) => ({
    title,
    rows: ids.map((id) => row(byId.get(id)!)),
  }));
  if (presetsAsDefault)
    sections[0].rows.push({ label: t("Tool presets"), keys: "1 – 9" });
  sections[1].rows.push({
    label: t("Constrain line to 15° increments"),
    keys: t("Shift"),
  });
  sections.push({
    title: t("Other"),
    rows: definitions
      .filter(
        ({ id }) =>
          !listed.has(id) && !(presetsAsDefault && id.startsWith("preset-")),
      )
      .map(row),
  });
  return sections
    .map(({ title, rows }) => ({ title, rows: rows.filter((r) => r.keys) }))
    .filter(({ rows }) => rows.length);
}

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
          <div className="shortcut-sections">
            {helpSections(shortcut).map(({ title, rows }) => (
              <section key={title} aria-label={title}>
                <h3>{title}</h3>
                <dl className="shortcut-list">
                  {rows.map(({ label, keys }) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>
                        {/* Split between keys, but keep a lone "+" key. */}
                        {keys.split(/\+(?=.)/).map((key, index) => (
                          <kbd key={index}>{key}</kbd>
                        ))}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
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
