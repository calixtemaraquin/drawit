import { useStudioBooks, useStudioSheets } from "./studioContexts";
import {
  memo,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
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

export type LibraryAction = "project" | "book" | "rename";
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
const modifiedDate = new Intl.DateTimeFormat("en", { dateStyle: "medium" });
const countOf = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? "" : "s"}`;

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
  useEffect(() => () => cache.clear(), [cache]);
  const single = bookState.folders.length === 1;
  const folder = single
    ? bookState.folders[0]
    : view === "project"
      ? bookState.folders.find((item) => item.id === folderId)
      : undefined;
  const books = bookState.library
    .filter((b) => b.folderId === folder?.id)
    .sort((a, b) => b.updatedAt - a.updatedAt);
  const activePage = sheets.pages.find((p) => p.id === sheets.activePage);
  const coverPage = latestEditedSheet(sheets);
  const empty =
    single &&
    bookState.library.length === 1 &&
    sheets.pages.length === 1 &&
    !activePage?.document &&
    !activePage?.json?.objects?.length;
  const disabled = pending || bookState.loading;
  useEffect(() => {
    heading.current?.focus();
    setEdit(undefined);
    setDeleting(undefined);
  }, [view, folderId]);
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
        placeholder={edit.kind === "book" ? "Book name" : "Project name"}
        aria-label={edit.kind === "book" ? "Book name" : "Project name"}
        value={draft}
        maxLength={60}
        disabled={disabled}
        onChange={(e) => setDraft(e.target.value)}
      />
      <button className="library-primary" disabled={disabled || !canSubmit}>
        {edit.id
          ? "Save name"
          : edit.kind === "book"
            ? "Create book"
            : "Create project"}
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() => setEdit(undefined)}
      >
        Cancel
      </button>
    </form>
  );
  return (
    <div className="library-home">
      <header className="library-toolbar">
        <button
          className="library-wordmark"
          onClick={onHome}
          aria-label="Drawit library"
        >
          <Brand />
        </button>
        <nav className="library-navigation" aria-label="Workspace">
          <button
            className="library-index"
            onClick={onHome}
            aria-current={view === "home" ? "page" : undefined}
          >
            <Icon name="books" size={18} />
            Library
          </button>
          <button
            className="command-launch"
            onClick={onCommands}
            aria-label="Command palette"
            title={`Command palette (${shortcut("palette")})`}
          >
            <Icon name="search" size={18} />
            <span>Command palette</span>
          </button>
          <button
            className="settings-launch"
            onClick={onSettings}
            aria-label="Settings"
            title="Settings"
          >
            <Icon name="settings" size={18} />
            <span>Settings</span>
          </button>
        </nav>
        {bookState.folders.length > 1 && (
          <nav className="library-projects" aria-label="Projects">
            <span>Projects</span>
            {bookState.folders.map((item) => (
              <button
                key={item.id}
                title={item.name}
                aria-current={folder?.id === item.id ? "page" : undefined}
                disabled={disabled}
                onClick={() => manageProject(item.id)}
              >
                <Icon name="folder" size={18} />
                <span>{item.name}</span>
              </button>
            ))}
          </nav>
        )}
      </header>
      <main className="library-content">
        {folder && !single && (
          <nav className="library-crumbs" aria-label="Location">
            <button onClick={onHome}>Library</button>
            <Icon name="right" size={18} />
            <span aria-current="page">{folder.name}</span>
          </nav>
        )}
        <div className="library-title">
          <div>
            <h1 ref={heading} tabIndex={-1}>
              {folder && !single ? folder.name : "Library"}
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
              Resume drawing
            </button>
            {folder && !single && (
              <button
                className="library-rename-project"
                aria-label="Rename project"
                title="Rename project"
                disabled={disabled}
                onClick={() => start("project", folder.id, folder.name)}
              >
                <Icon name="edit" size={18} />
                <span>Rename project</span>
              </button>
            )}
            <button
              className="library-primary"
              disabled={disabled}
              onClick={() => start(folder ? "book" : "project")}
            >
              <Icon name="plus" size={18} />
              {folder ? "New book" : "New project"}
            </button>
            {single && (
              <details className="library-organize">
                <summary aria-label="Organize library" title="Organize library">
                  <Icon name="more" size={18} />
                </summary>
                <button
                  disabled={disabled}
                  onClick={(e) => {
                    e.currentTarget.closest("details")?.removeAttribute("open");
                    start("project");
                  }}
                >
                  New project
                </button>
              </details>
            )}
          </div>
        </div>
        {edit && form}
        {empty && !bookState.loading && (
          <SheetStart {...{ shortcut, newSheet, openImport: onImport }} />
        )}
        {folder ? (
          books.length ? (
            <ul className="book-shelf" aria-label="Books">
              {books.map((book) => (
                <li key={book.id}>
                  <button
                    className="book-pick"
                    aria-label={`Open ${book.name}`}
                    disabled={disabled}
                    onClick={() => onOpenBook(book.id)}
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
                      <span>{book.name}</span>
                    </strong>
                  </button>
                  <div className="book-details">
                    <small className="book-meta">
                      <span>{countOf(book.pageCount, "sheet")}</span>
                      <time
                        title="Last modified"
                        dateTime={new Date(book.updatedAt).toISOString()}
                      >
                        {modifiedDate.format(book.updatedAt)}
                      </time>
                    </small>
                    <button
                      className="library-icon-button"
                      disabled={disabled}
                      aria-label={`Rename ${book.name}`}
                      title="Rename book"
                      onClick={() => start("book", book.id, book.name)}
                    >
                      <Icon name="edit" size={18} />
                    </button>
                    <button
                      className="library-icon-button"
                      disabled={disabled}
                      aria-label={`Delete ${book.name}`}
                      title="Delete book"
                      onClick={() => {
                        setEdit(undefined);
                        setDeleting(book.id);
                      }}
                    >
                      <Icon name="trash" size={18} />
                    </button>
                  </div>
                  {deleting === book.id && (
                    <div className="book-confirm">
                      <p>Delete this book and its sheets?</p>
                      <button
                        disabled={disabled}
                        onClick={() => setDeleting(undefined)}
                      >
                        Cancel
                      </button>
                      <button
                        className="library-danger"
                        disabled={disabled}
                        onClick={async () => {
                          setPending(true);
                          try {
                            if (await bookState.removeProject(book.id))
                              setDeleting(undefined);
                          } finally {
                            setPending(false);
                          }
                        }}
                      >
                        Delete book
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <div className="library-empty">
              <p>This project has no books yet.</p>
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
                Delete empty project
              </button>
            </div>
          )
        ) : (
          <ul className="book-shelf" aria-label="Projects">
            {bookState.folders.map((item) => {
              const members = bookState.library.filter(
                (book) => book.folderId === item.id,
              );
              const last = members.reduce<(typeof members)[number] | undefined>(
                (latest, b) =>
                  !latest || b.updatedAt > latest.updatedAt ? b : latest,
                undefined,
              );
              return (
                <li key={item.id}>
                  <button
                    className="book-pick"
                    aria-label={`Open ${item.name}`}
                    onClick={() => onProject(item.id)}
                    disabled={disabled}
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
                      <div className="cover-sheet">No sheets yet</div>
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
                      title="Manage project"
                      aria-label={`Manage ${item.name}`}
                      disabled={disabled}
                      onClick={() => manageProject(item.id)}
                    >
                      <Icon name="settings" size={18} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </div>
  );
});

export default LibraryHome;
