import { useStudioBooks, useStudioSheets } from "./studioContexts";
import {
  memo,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type RefObject,
} from "react";
import { Brand } from "./Brand";
import { Icon } from "./icons";
import { latestEditedSheet } from "./project";
import { BookPreview } from "./BookPreview";
import { SheetStart } from "./SheetStart";
import { SheetThumbnails } from "./sheetThumbnails";
import "./home.css";
import { plural, t, timeAgo } from "./i18n";

export type LibraryAction = "project" | "book" | "rename";

// Each notebook keeps its cover colour: an FNV-1a hash of its id picks a token.
function coverOf(id: string) {
  let hash = 0x811c9dc5;
  for (const char of id)
    hash = Math.imul(hash ^ char.charCodeAt(0), 0x01000193);
  return {
    "--cover": `var(--cover-${((hash >>> 0) % 7) + 1})`,
  } as CSSProperties;
}
type Props = {
  view: "home" | "project";
  folderId: string | null;
  onHome: () => void;
  onCommands: () => void;
  onSettings: () => void;
  shortcut: (id: string) => string;
  newSheet: () => void;
  onImport: () => void;
  actionRef: RefObject<((action: LibraryAction) => void) | null>;
  onProject: (id: string) => void;
  manageProject: (id: string) => void;
  onOpenBook: (id: string) => void;
  onCreateBook: (name: string, folderId: string) => Promise<boolean>;
};
type Edit = { kind: "project" | "book"; id?: string };
const COUNTS = {
  book: ["{count} book", "{count} books"],
  project: ["{count} project", "{count} projects"],
  sheet: ["{count} sheet", "{count} sheets"],
} as const;
const countOf = (count: number, word: keyof typeof COUNTS) =>
  plural(count, COUNTS[word][0], COUNTS[word][1]);

// A small "are you sure?" card under the item about to be deleted.
function DeleteConfirm({
  message,
  action,
  disabled,
  cancel,
  confirm,
}: {
  message: string;
  action: string;
  disabled: boolean;
  cancel: () => void;
  confirm: () => void;
}) {
  const id = useId();
  return (
    <div
      className="book-confirm"
      role="alertdialog"
      aria-labelledby={id}
      onKeyDown={(event) => {
        if (event.key === "Escape") cancel();
      }}
    >
      <p id={id}>{message}</p>
      <button disabled={disabled} onClick={cancel} autoFocus>
        {t("Cancel")}
      </button>
      <button className="library-danger" disabled={disabled} onClick={confirm}>
        {action}
      </button>
    </div>
  );
}

const LibraryHome = memo(function LibraryHome({
  view,
  folderId,
  onHome,
  onCommands,
  onSettings,
  shortcut,
  newSheet,
  onImport,
  actionRef,
  onProject,
  manageProject,
  onOpenBook,
  onCreateBook,
}: Props) {
  const bookState = useStudioBooks();
  const sheets = useStudioSheets();
  const heading = useRef<HTMLHeadingElement>(null);
  const [edit, setEdit] = useState<Edit>();
  const [draft, setDraft] = useState("");
  const [deleting, setDeleting] = useState<string>();
  const [pending, setPending] = useState(false);
  const [cache] = useState(
    () => new SheetThumbnails({ width: 400, height: 300 }),
  );
  // A cache keeps one preview per book, and a recent book is also on its
  // project's cover: the small covers get their own.
  const [recentCache] = useState(
    () => new SheetThumbnails({ width: 128, height: 96 }),
  );
  useEffect(
    () => () => {
      cache.clear();
      recentCache.clear();
    },
    [cache, recentCache],
  );
  const single = bookState.folders.length === 1;
  const folder = single
    ? bookState.folders[0]
    : view === "project"
      ? bookState.folders.find((item) => item.id === folderId)
      : undefined;
  const books = bookState.library
    .filter((b) => b.folderId === folder?.id)
    .sort((a, b) => b.updatedAt - a.updatedAt);
  // The library opens on the books edited last once a project holds several:
  // until then, each project cover already opens its only book.
  const recents =
    folder ||
    new Set(bookState.library.map((book) => book.folderId)).size ===
      bookState.library.length
      ? []
      : [...bookState.library]
          .sort((a, b) => b.updatedAt - a.updatedAt)
          .slice(0, 4);
  const recentsTitle = useId();
  const activePage = sheets.pages.find((p) => p.id === sheets.activePage);
  const coverPage = latestEditedSheet(sheets);
  const empty =
    single &&
    bookState.library.length === 1 &&
    sheets.pages.length === 1 &&
    !activePage?.document &&
    !activePage?.json?.objects?.length;
  const disabled = pending || bookState.loading;
  const currentFolder = bookState.library.find(
    (book) => book.id === bookState.projectId,
  )?.folderId;
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(
    () => new Set(currentFolder ? [currentFolder] : []),
  );
  function toggleFolder(id: string) {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  useEffect(() => {
    heading.current?.focus();
    setEdit(undefined);
    setDeleting(undefined);
  }, [view, folderId]);
  function folderDeletion(id: string, name: string) {
    const count = bookState.library.filter(
      (book) => book.folderId === id,
    ).length;
    return count
      ? t("Delete the project “{name}” and {books}? This cannot be undone.", {
          name,
          books: countOf(count, "book"),
        })
      : t("Delete the empty project “{name}”?", { name });
  }
  async function deleteFolder(id: string, then?: () => void) {
    setPending(true);
    try {
      if (await bookState.deleteFolder(id)) {
        setDeleting(undefined);
        then?.();
      }
    } finally {
      setPending(false);
    }
  }
  function start(kind: Edit["kind"], id?: string, name = "") {
    setDeleting(undefined);
    setDraft(name);
    setEdit({ kind, id });
  }
  useImperativeHandle(actionRef, () => (action) => {
    if (disabled) return;
    if (action === "rename" && folder) start("project", folder.id, folder.name);
    else if (action === "book" && folder) start("book");
    else if (action === "project") start("project");
  });
  const canSubmit =
    !!edit && (!!draft.trim() || (edit.kind === "book" && !edit.id));
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (disabled || !edit || !canSubmit) return;
    setPending(true);
    try {
      if (edit.id) {
        if (
          await (edit.kind === "book"
            ? bookState.renameBook(edit.id, draft)
            : bookState.renameFolder(edit.id, draft))
        )
          setEdit(undefined);
      } else if (edit.kind === "book" && folder) {
        if (await onCreateBook(draft, folder.id)) setEdit(undefined);
      } else if (edit.kind === "project") {
        const id = await bookState.createFolder(draft);
        if (id) {
          setEdit(undefined);
          manageProject(id);
        }
      }
    } finally {
      setPending(false);
    }
  }
  const form = edit && (
    <form className="library-form" onSubmit={(e) => void submit(e)}>
      <input
        key={edit.kind + edit.id}
        autoFocus
        required={edit.kind !== "book" || !!edit.id}
        placeholder={edit.kind === "book" ? t("Book name") : t("Project name")}
        aria-label={edit.kind === "book" ? t("Book name") : t("Project name")}
        value={draft}
        maxLength={60}
        disabled={disabled}
        onChange={(e) => setDraft(e.target.value)}
      />
      <button className="library-primary" disabled={disabled || !canSubmit}>
        {edit.id
          ? t("Save name")
          : edit.kind === "book"
            ? t("Create book")
            : t("Create project")}
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() => setEdit(undefined)}
      >
        {t("Cancel")}
      </button>
    </form>
  );
  return (
    <div className="library-home">
      <header className="library-toolbar">
        <button
          className="library-wordmark"
          onClick={onHome}
          aria-label={t("Drawit library")}
        >
          <Brand />
        </button>
        <nav className="library-navigation" aria-label={t("Workspace")}>
          <div className="command-row">
            <button
              className="command-launch"
              onClick={onCommands}
              aria-label={t("Search, command palette")}
              title={t("Command palette ({shortcut})", {
                shortcut: shortcut("palette"),
              })}
            >
              <Icon name="search" size={18} />
              <span>{t("Search")}</span>
            </button>
            {shortcut("palette") && (
              <kbd aria-hidden="true">{shortcut("palette")}</kbd>
            )}
          </div>
          <button
            className="library-index"
            onClick={onHome}
            aria-current={view === "home" ? "page" : undefined}
          >
            <Icon name="books" size={18} />
            {t("Library")}
          </button>
          <button
            className="settings-launch"
            onClick={onSettings}
            aria-label={t("Settings")}
            title={t("Settings")}
          >
            <Icon name="settings" size={18} />
            <span>{t("Settings")}</span>
          </button>
        </nav>
        <nav className="library-projects" aria-label={t("Projects")}>
          <div className="library-projects-label">
            <span>{t("Projects")}</span>
            <button
              className="tree-add"
              aria-label={t("Add a project")}
              title={t("Add a project")}
              disabled={disabled}
              onClick={() => start("project")}
            >
              <Icon name="plus" size={18} />
            </button>
          </div>
          <ul>
            {bookState.folders.map((item) => {
              const open = expanded.has(item.id);
              const members = bookState.library
                .filter((book) => book.folderId === item.id)
                .sort((a, b) => b.updatedAt - a.updatedAt);
              return (
                <li key={item.id}>
                  <div className="tree-row">
                    <button
                      className="tree-toggle"
                      aria-expanded={open}
                      aria-label={
                        open
                          ? t("Hide books in {name}", { name: item.name })
                          : t("Show books in {name}", { name: item.name })
                      }
                      title={open ? t("Hide books") : t("Show books")}
                      onClick={() => toggleFolder(item.id)}
                    >
                      <Icon name="right" size={18} />
                    </button>
                    <button
                      className="tree-project"
                      title={item.name}
                      aria-current={
                        view === "project" && folder?.id === item.id
                          ? "page"
                          : undefined
                      }
                      disabled={disabled}
                      onClick={() => manageProject(item.id)}
                    >
                      <Icon name="folder" size={18} />
                      <span>{item.name}</span>
                    </button>
                  </div>
                  {open && (
                    <ul className="tree-books">
                      {members.map((book) => (
                        <li key={book.id}>
                          <button
                            className="tree-book"
                            aria-label={t("Open book {name}", {
                              name: book.name,
                            })}
                            title={book.name}
                            data-current={
                              book.id === bookState.projectId || undefined
                            }
                            disabled={disabled}
                            onClick={() => onOpenBook(book.id)}
                          >
                            <Icon name="page" size={18} />
                            <span>
                              {book.name}
                              {book.recovered && " · " + t("Recovered copy")}
                            </span>
                          </button>
                        </li>
                      ))}
                      {!members.length && (
                        <li className="tree-empty">{t("No books yet")}</li>
                      )}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>
      </header>
      <main className="library-content">
        {folder && !single && (
          <nav className="library-crumbs" aria-label={t("Location")}>
            <button onClick={onHome}>{t("Library")}</button>
            <Icon name="right" size={18} />
            <span aria-current="page">{folder.name}</span>
          </nav>
        )}
        <div className="library-title">
          <div>
            <h1 ref={heading} tabIndex={-1}>
              {folder && !single ? folder.name : t("Library")}
            </h1>
            <p>
              {folder
                ? countOf(books.length, "book")
                : countOf(bookState.folders.length, "project")}
            </p>
          </div>
          <div className="library-title-actions">
            <button
              className="library-resume"
              disabled={disabled || !bookState.library.length}
              onClick={() => onOpenBook(bookState.projectId)}
            >
              <Icon name="pencil" size={18} />
              {t("Resume drawing")}
            </button>
            {folder && !single && (
              <button
                className="library-rename-project"
                aria-label={t("Rename project")}
                title={t("Rename project")}
                disabled={disabled}
                onClick={() => start("project", folder.id, folder.name)}
              >
                <Icon name="edit" size={18} />
                <span>{t("Rename project")}</span>
              </button>
            )}
            {folder && !single && (
              <button
                className="library-rename-project library-delete-project"
                aria-label={t("Delete project")}
                title={t("Delete project")}
                disabled={disabled}
                onClick={() => {
                  setEdit(undefined);
                  setDeleting(folder.id);
                }}
              >
                <Icon name="trash" size={18} />
                <span>{t("Delete project")}</span>
              </button>
            )}
            <button
              className="library-primary"
              disabled={disabled}
              onClick={() => start(folder ? "book" : "project")}
            >
              <Icon name="plus" size={18} />
              {folder ? t("New book") : t("New project")}
            </button>
            {single && (
              <details className="library-organize">
                <summary
                  aria-label={t("Organize library")}
                  title={t("Organize library")}
                >
                  <Icon name="more" size={18} />
                </summary>
                <button
                  disabled={disabled}
                  onClick={(e) => {
                    e.currentTarget.closest("details")?.removeAttribute("open");
                    start("project");
                  }}
                >
                  {t("New project")}
                </button>
              </details>
            )}
          </div>
        </div>
        {edit && form}
        {folder && !single && deleting === folder.id && (
          <DeleteConfirm
            message={folderDeletion(folder.id, folder.name)}
            action={t("Delete project")}
            disabled={disabled}
            cancel={() => setDeleting(undefined)}
            confirm={() => deleteFolder(folder.id, onHome)}
          />
        )}
        {empty && !bookState.loading && (
          <SheetStart {...{ shortcut, newSheet, openImport: onImport }} />
        )}
        {recents.length > 0 && (
          <section className="library-recents" aria-labelledby={recentsTitle}>
            <h2 id={recentsTitle}>{t("Recent")}</h2>
            <ul>
              {recents.map((book) => {
                const project = bookState.folders.find(
                  (item) => item.id === book.folderId,
                )?.name;
                return (
                  <li key={book.id}>
                    <button
                      className="recent-book"
                      disabled={disabled}
                      onClick={() => onOpenBook(book.id)}
                      style={coverOf(book.id)}
                    >
                      <span className="recent-cover" aria-hidden="true">
                        <BookPreview
                          cache={recentCache}
                          book={book}
                          page={
                            book.id === bookState.projectId
                              ? coverPage
                              : undefined
                          }
                        />
                      </span>
                      <span className="recent-text">
                        <strong>{book.name}</strong>{" "}
                        <small>
                          {project && project !== book.name && project + " · "}
                          {timeAgo(book.updatedAt)}
                        </small>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
        {folder ? (
          books.length ? (
            <ul className="book-shelf" aria-label={t("Books")}>
              {books.map((book) => (
                <li key={book.id}>
                  <button
                    className="book-pick"
                    aria-label={t("Open {name}", { name: book.name })}
                    disabled={disabled}
                    onClick={() => onOpenBook(book.id)}
                    style={coverOf(book.id)}
                  >
                    <BookPreview
                      cache={cache}
                      book={book}
                      page={
                        book.id === bookState.projectId ? coverPage : undefined
                      }
                    />
                    <strong>
                      <Icon name="page" size={18} />
                      <span>
                        {book.name}
                        {book.recovered && " · " + t("Recovered copy")}
                      </span>
                    </strong>
                  </button>
                  <div className="book-details">
                    <small className="book-meta">
                      <span>{countOf(book.pageCount, "sheet")}</span>
                      <time
                        title={t("Last modified")}
                        dateTime={new Date(book.updatedAt).toISOString()}
                      >
                        {timeAgo(book.updatedAt)}
                      </time>
                    </small>
                    <button
                      className="library-icon-button"
                      disabled={disabled}
                      aria-label={t("Rename {name}", { name: book.name })}
                      title={t("Rename book")}
                      onClick={() => start("book", book.id, book.name)}
                    >
                      <Icon name="edit" size={18} />
                    </button>
                    <button
                      className="library-icon-button"
                      disabled={disabled}
                      aria-label={t("Delete {name}", { name: book.name })}
                      title={t("Delete book")}
                      onClick={() => {
                        setEdit(undefined);
                        setDeleting(book.id);
                      }}
                    >
                      <Icon name="trash" size={18} />
                    </button>
                  </div>
                  {deleting === book.id && (
                    <DeleteConfirm
                      message={t("Delete this book and its sheets?")}
                      action={t("Delete book")}
                      disabled={disabled}
                      cancel={() => setDeleting(undefined)}
                      confirm={async () => {
                        setPending(true);
                        try {
                          if (await bookState.removeProject(book.id))
                            setDeleting(undefined);
                        } finally {
                          setPending(false);
                        }
                      }}
                    />
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <div className="library-empty">
              <p>{t("This project has no books yet.")}</p>
              <button
                className="library-danger"
                disabled={disabled}
                onClick={async () => {
                  setPending(true);
                  try {
                    if (await bookState.deleteFolder(folder.id)) onHome();
                  } finally {
                    setPending(false);
                  }
                }}
              >
                {t("Delete empty project")}
              </button>
            </div>
          )
        ) : (
          <>
            {recents.length > 0 && (
              <h2 className="library-section">{t("Projects")}</h2>
            )}
            <ul className="book-shelf" aria-label={t("Projects")}>
              {bookState.folders.map((item) => {
                const members = bookState.library.filter(
                  (book) => book.folderId === item.id,
                );
                const last = members.reduce<
                  (typeof members)[number] | undefined
                >(
                  (latest, b) =>
                    !latest || b.updatedAt > latest.updatedAt ? b : latest,
                  undefined,
                );
                return (
                  <li key={item.id}>
                    <button
                      className="book-pick"
                      aria-label={t("Open {name}", { name: item.name })}
                      onClick={() => onProject(item.id)}
                      disabled={disabled}
                      style={coverOf(item.id)}
                    >
                      {last ? (
                        <BookPreview
                          book={last}
                          cache={cache}
                          page={
                            last.id === bookState.projectId
                              ? coverPage
                              : undefined
                          }
                        />
                      ) : (
                        <div className="cover-sheet">
                          <span className="cover-label">
                            {t("No sheets yet")}
                          </span>
                        </div>
                      )}
                      <strong>
                        <Icon name="folder" size={18} />
                        <span>{item.name}</span>
                      </strong>
                    </button>
                    <div className="book-details">
                      <small>{countOf(members.length, "book")}</small>
                      <button
                        className="library-icon-button"
                        title={t("Manage project")}
                        aria-label={t("Manage {name}", { name: item.name })}
                        disabled={disabled}
                        onClick={() => manageProject(item.id)}
                      >
                        <Icon name="settings" size={18} />
                      </button>
                      <button
                        className="library-icon-button"
                        title={t("Delete project")}
                        aria-label={t("Delete project {name}", {
                          name: item.name,
                        })}
                        disabled={disabled}
                        onClick={() => {
                          setEdit(undefined);
                          setDeleting(item.id);
                        }}
                      >
                        <Icon name="trash" size={18} />
                      </button>
                    </div>
                    {deleting === item.id && (
                      <DeleteConfirm
                        message={folderDeletion(item.id, item.name)}
                        action={t("Delete project")}
                        disabled={disabled}
                        cancel={() => setDeleting(undefined)}
                        confirm={() => deleteFolder(item.id)}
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

export default LibraryHome;
