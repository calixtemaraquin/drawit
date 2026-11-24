import { useState } from "react";
import { IconButton, type StudioDrawing } from "./studioControls";

export function SheetNotes({ d }: { d: StudioDrawing }) {
  const [openSheet, setOpenSheet] = useState<string>();
  const notes = d.objects.filter(
    (item) => item.annotationKind === "note" && item.visible,
  );
  if (!notes.length) return null;
  const sheetKey = `${d.projectId}:${d.activePage}`;
  const open = openSheet === sheetKey;
  return (
    <div className="sheet-notes">
      <IconButton
        icon="note"
        label="Sheet notes"
        active={open}
        onClick={() => setOpenSheet(open ? undefined : sheetKey)}
      />
      {open && (
        <section className="sheet-notes-list" aria-label="Notes on this sheet">
          <h2>Sheet notes</h2>
          {notes.map((item) => (
            <button
              type="button"
              key={item.id}
              onClick={() => {
                const point = item.getCenterPoint();
                d.centerOn(point.x, point.y);
                setOpenSheet(undefined);
                d.annotations.editNote(point, item);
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
  d,
  note,
}: {
  d: StudioDrawing;
  note: NonNullable<StudioDrawing["annotations"]["note"]>;
}) {
  const [text, setText] = useState(note.text);
  const x = d.view.x + note.point.x * d.view.zoom + 18;
  const y = d.view.y + note.point.y * d.view.zoom + 28;
  return (
    <form
      className="sheet-note-editor"
      aria-label="Edit sheet note"
      style={{
        left: `clamp(6px, ${x}px, calc(100% - 254px))`,
        top: `clamp(31px, ${y}px, calc(100% - 150px))`,
      }}
      onSubmit={(event) => {
        event.preventDefault();
        d.annotations.saveNote(note, text);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          d.annotations.closeNote();
        }
      }}
    >
      <label>
        Note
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
          onClick={d.annotations.closeNote}
        >
          Cancel
        </button>
        <button
          type="submit"
          className="primary-button"
          disabled={!text.trim()}
        >
          Save note
        </button>
      </div>
    </form>
  );
}
