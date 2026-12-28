import { memo, useEffect, useRef, useState } from "react";
import { BookIcon } from "./EmojiPicker";
import { splitBookName } from "./bookEmoji";
import { Icon } from "./icons";
import { DeleteConfirm } from "./LibraryHome";
import { daysLeft } from "./storage";
import { useStudioBooks } from "./studioContexts";
import { IconButton } from "./studioControls";
import { plural, t } from "./i18n";

export const TrashPage = memo(function TrashPage({
  sidebarOpen,
  showSidebar,
}: {
  sidebarOpen: boolean;
  showSidebar: () => void;
}) {
  const { trash, loading, restoreBook, deleteForGood } = useStudioBooks();
  const heading = useRef<HTMLHeadingElement>(null);
  // The id of one book, or "" for all of them.
  const [deleting, setDeleting] = useState<string>();
  // The row that was used is gone: the keyboard starts again from the title.
  useEffect(() => heading.current?.focus(), [trash.length]);
  async function remove(ids: string[]) {
    await deleteForGood(ids);
    setDeleting(undefined);
  }
  return (
    <div className="library-home">
      <main className="library-content">
        {!sidebarOpen && (
          <IconButton
            icon="panelOpen"
            label={t("Show sidebar")}
            onClick={showSidebar}
          />
        )}
        <h1 ref={heading} tabIndex={-1}>
          {t("Trash")}
        </h1>
        {!trash.length ? (
          <p>{t("The trash is empty.")}</p>
        ) : (
          <>
            <p>{t("Deleted books stay here for 30 days.")}</p>
            <div className="library-actions">
              <button
                className="library-danger"
                disabled={loading}
                onClick={() => setDeleting("")}
              >
                <Icon name="trash" size={18} />
                {t("Empty the trash")}
              </button>
            </div>
            {deleting === "" && (
              <DeleteConfirm
                message={plural(
                  trash.length,
                  "Delete {count} book for good? This cannot be undone.",
                  "Delete {count} books for good? This cannot be undone.",
                )}
                action={t("Empty the trash")}
                disabled={loading}
                cancel={() => setDeleting(undefined)}
                confirm={() => remove(trash.map(({ entry }) => entry.id))}
              />
            )}
            <ul className="trash-list" aria-label={t("Deleted books")}>
              {trash.map((book) => {
                const { id, name, pageCount } = book.entry;
                return (
                  <li className="trash-row" key={id}>
                    <BookIcon name={name} />
                    <span className="trash-book">
                      <strong>{splitBookName(name).text}</strong>
                      <small>
                        {plural(pageCount, "{count} sheet", "{count} sheets")}
                        {" · "}
                        {plural(
                          daysLeft(book),
                          "{count} day left",
                          "{count} days left",
                        )}
                      </small>
                    </span>
                    <button
                      disabled={loading}
                      aria-label={t("Restore {name}", { name })}
                      onClick={() => void restoreBook(id)}
                    >
                      {t("Restore")}
                    </button>
                    <button
                      className="library-icon-button"
                      disabled={loading}
                      aria-label={t("Delete {name} for good", { name })}
                      title={t("Delete for good")}
                      onClick={() => setDeleting(id)}
                    >
                      <Icon name="trash" size={18} />
                    </button>
                    {deleting === id && (
                      <DeleteConfirm
                        message={t(
                          "Delete “{name}” for good? This cannot be undone.",
                          { name },
                        )}
                        action={t("Delete for good")}
                        disabled={loading}
                        cancel={() => setDeleting(undefined)}
                        confirm={() => remove([id])}
                      />
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </main>
    </div>
  );
});
