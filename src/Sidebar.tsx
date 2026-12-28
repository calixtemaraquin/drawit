import { memo, useEffect, useState } from "react";
import { BookIcon } from "./EmojiPicker";
import { splitBookName } from "./bookEmoji";
import { Brand } from "./Brand";
import type { Bindings } from "./commands";
import { Icon } from "./icons";
import { SheetPanel } from "./SheetPanel";
import { SheetThumbnails } from "./sheetThumbnails";
import type { LibraryEntry } from "./storage";
import { useStudioBooks } from "./studioContexts";
import { IconButton, type StudioScreen } from "./studioControls";
import { t } from "./i18n";

// The one place for books and sheets, on every screen.
export const Sidebar = memo(function Sidebar({
  screen,
  projectId,
  hide,
  onHome,
  onSearch,
  onSettings,
  onTrash,
  onProject,
  onBook,
  onSheet,
  shortcut,
  bindings,
}: {
  screen: StudioScreen;
  projectId: string | null;
  hide: () => void;
  onHome: () => void;
  onSearch: () => void;
  onSettings: () => void;
  onTrash: () => void;
  onProject: (id: string) => void;
  onBook: (id: string) => void;
  onSheet: () => void;
  shortcut: (id: string) => string;
  bindings: Bindings;
}) {
  const {
    library,
    folders,
    trash,
    loading,
    projectId: openId,
  } = useStudioBooks();
  const [thumbnails] = useState(() => new SheetThumbnails());
  useEffect(() => () => thumbnails.clear(), [thumbnails, openId]);
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const inBook = screen === "book";
  // A book has one place: a favorite leaves the list of its project.
  const favorites = library.filter((book) => book.favorite);
  const others = library.filter((book) => !book.favorite);

  function toggle(id: string) {
    const next = new Set(closed);
    if (!next.delete(id)) next.add(id);
    setClosed(next);
  }
  const shelf = (books: LibraryEntry[]) => (
    <ul className="tree-books">
      {books
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .map((book) => {
          const open = inBook && book.id === openId;
          return (
            <li key={book.id}>
              <button
                className="side-row"
                aria-label={t("Open book {name}", { name: book.name })}
                aria-current={open ? "page" : undefined}
                title={book.name}
                disabled={loading}
                onClick={() => onBook(book.id)}
              >
                <BookIcon name={book.name} />
                <span>
                  {splitBookName(book.name).text}
                  {book.recovered && " · " + t("Recovered copy")}
                </span>
              </button>
              {open && (
                <SheetPanel
                  cache={thumbnails}
                  bindings={bindings}
                  picked={onSheet}
                />
              )}
            </li>
          );
        })}
    </ul>
  );

  return (
    <aside className="sidebar" aria-label={t("Books and sheets")}>
      <div className="sidebar-top">
        <span className="wordmark">
          <Brand />
        </span>
        <IconButton
          icon="panelClose"
          label={t("Hide sidebar")}
          onClick={hide}
        />
      </div>
      <nav aria-label={t("Workspace")}>
        <button
          className="side-row"
          onClick={onSearch}
          aria-label={t("Search, command palette")}
          data-keys={shortcut("palette") || undefined}
        >
          <Icon name="search" size={18} />
          <span>{t("Search")}</span>
        </button>
        <button
          className="side-row"
          onClick={onHome}
          aria-current={screen === "home" ? "page" : undefined}
        >
          <Icon name="home" size={18} />
          <span>{t("Home")}</span>
        </button>
      </nav>
      {favorites.length > 0 && (
        <nav aria-label={t("Favorites")}>
          <h2>{t("Favorites")}</h2>
          {shelf(favorites)}
        </nav>
      )}
      {folders.length < 2 ? (
        others.length > 0 && (
          <nav className="sidebar-books" aria-label={t("Books")}>
            <h2>{t("Books")}</h2>
            {shelf(others)}
          </nav>
        )
      ) : (
        <nav className="sidebar-books" aria-label={t("Projects")}>
          <h2>{t("Projects")}</h2>
          {folders.map((folder) => {
            const open = !closed.has(folder.id);
            return (
              <section key={folder.id} aria-label={folder.name}>
                <div className="tree-row">
                  <button
                    className="tree-toggle"
                    aria-expanded={open}
                    aria-label={
                      open
                        ? t("Hide books in {name}", { name: folder.name })
                        : t("Show books in {name}", { name: folder.name })
                    }
                    onClick={() => toggle(folder.id)}
                  >
                    <Icon name="right" size={18} />
                  </button>
                  <button
                    className="side-row"
                    title={folder.name}
                    aria-current={
                      screen === "project" && projectId === folder.id
                        ? "page"
                        : undefined
                    }
                    disabled={loading}
                    onClick={() => onProject(folder.id)}
                  >
                    <span>{folder.name}</span>
                  </button>
                </div>
                {open &&
                  (library.some((book) => book.folderId === folder.id) ? (
                    shelf(others.filter((book) => book.folderId === folder.id))
                  ) : (
                    <p className="tree-empty">{t("No books yet")}</p>
                  ))}
              </section>
            );
          })}
        </nav>
      )}
      <div className="sidebar-end">
        {(trash.length > 0 || screen === "trash") && (
          <button
            className="side-row"
            onClick={onTrash}
            aria-current={screen === "trash" ? "page" : undefined}
          >
            <Icon name="trash" size={18} />
            <span>{t("Trash")}</span>
          </button>
        )}
        <button className="side-row" onClick={onSettings}>
          <Icon name="settings" size={18} />
          <span>{t("Settings")}</span>
        </button>
      </div>
    </aside>
  );
});
