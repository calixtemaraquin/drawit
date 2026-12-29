import {
  useStudioAnnotations,
  useStudioSelection,
  useStudioBooks,
  useStudioSheets,
  useStudioView,
} from "./studioContexts";
import { sheetNotes } from "./annotations";
import { useState } from "react";
import { IconButton, type StudioDrawing } from "./studioControls";
import { interfaceSize } from "./mobileLayout";
import { t } from "./i18n";

export function SheetNotes() {
  const annotations = useStudioAnnotations();
  const selection = useStudioSelection();
  const bookState = useStudioBooks();
  const sheets = useStudioSheets();
  const viewport = useStudioView();
  const [openSheet, setOpenSheet] = useState<string>();
  const notes = sheetNotes(selection.objects);
  if (!notes.length) return null;
  const sheetKey = `${bookState.projectId}:${sheets.activePage}`;
  const open = openSheet === sheetKey;
  return (
    <div className="sheet-notes">
      <IconButton
        icon="note"
        label={t("Sheet notes")}
        active={open}
        onClick={() => setOpenSheet(open ? undefined : sheetKey)}
      />
      {open && (
        <section
          className="sheet-notes-list"
          aria-label={t("Notes on this sheet")}
        >
          <h2>{t("Sheet notes")}</h2>
          {notes.map((item) => (
            <button
              type="button"
              key={item.id}
              onClick={() => {
                const point = item.getCenterPoint();
                viewport.centerOn(point.x, point.y);
                setOpenSheet(undefined);
                annotations.editNote(point, item);
              }}
            >
              {item.noteText}
            </button>
          ))}
        </section>
      )}
    </div>
  );
}

export function NoteEditor({
  note,
}: {
  note: NonNullable<StudioDrawing["annotations"]["note"]>;
}) {
  const annotations = useStudioAnnotations();
  const viewport = useStudioView();
  const [text, setText] = useState(note.text);
  const { x: left, y: top, zoom } = viewport.view;
  const x = (left + note.point.x * zoom) / interfaceSize() + 18;
  const y = (top + note.point.y * zoom) / interfaceSize() + 28;
  return (
    <form
      className="sheet-note-editor"
      aria-label={t("Edit sheet note")}
      style={{
        left: `clamp(6px, ${x}px, calc(100% - 254px))`,
        top: `clamp(31px, ${y}px, calc(100% - 150px))`,
      }}
      onSubmit={(event) => {
        event.preventDefault();
        annotations.saveNote(note, text);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          annotations.closeNote();
        }
      }}
    >
      <label>
        {t("Note")}
        <textarea
          autoFocus
          rows={3}
          maxLength={1000}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      </label>
      <div className="annotation-dialog-actions">
        <button
          type="button"
          className="secondary-button"
          onClick={annotations.closeNote}
        >
          {t("Cancel")}
        </button>
        <button
          type="submit"
          className="primary-button"
          disabled={!text.trim()}
        >
          {t("Save note")}
        </button>
      </div>
    </form>
  );
}
