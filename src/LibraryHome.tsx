import { useStudioBooks, useStudioSheets } from "./studioContexts";
import {
  memo,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type RefObject,
} from "react";
import { BookIcon, EmojiPicker } from "./EmojiPicker";
import { splitBookName } from "./bookEmoji";
import { Icon } from "./icons";
import { latestEditedSheet } from "./project";
import { BookPreview } from "./BookPreview";
import { SheetThumbnails } from "./sheetThumbnails";
import "./home.css";
import { IconButton } from "./studioControls";
import { plural, t, timeAgo } from "./i18n";

export type LibraryAction = "project" | "book" | "rename";

type Props = {
  view: "home" | "project";
  folderId: string | null;
  // The page is about to change.
  leaving: boolean;
  sidebarOpen: boolean;
  showSidebar: () => void;
  onHome: () => void;
  onImport: () => void;
  onSample: () => Promise<void>;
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
export function DeleteConfirm({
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
  leaving,
  sidebarOpen,
  showSidebar,
  onHome,
  onImport,
  onSample,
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
  // Until something is written, the way in is an exercise to try.
  const newcomer =
    bookState.library.length === 1 && !bookState.library[0].revision;
  const recentsTitle = useId();
  const coverPage = latestEditedSheet(sheets);
  const disabled = pending || leaving || bookState.loading;
  const currentFolder = bookState.library.find(
    (book) => book.id === bookState.projectId,
  )?.folderId;
  // Before the page shows, or a fast click on it would be undone.
  useLayoutEffect(() => {
    heading.current?.focus();
    setEdit(undefined);
    setDeleting(undefined);
  }, [view, folderId]);
  function folderDeletion(id: string, name: string) {
    const count = bookState.library.filter(
      (book) => book.folderId === id,
    ).length;
    return count
      ? t("Delete the project “{name}” and move {books} to the trash?", {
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
  async function deleteBook(id: string) {
    setEdit(undefined);
    setPending(true);
    await bookState.removeProject(id);
    setPending(false);
    heading.current?.focus();
  }
  // Where a new book goes when several projects could take it.
  const [target, setTarget] = useState<string>();
  const home = folder?.id ?? target ?? currentFolder;
  function start(kind: Edit["kind"], id?: string, name = "") {
    setDeleting(undefined);
    setTarget(undefined);
    setDraft(name);
    setEdit({ kind, id });
  }
  useImperativeHandle(actionRef, () => (action) => {
    if (disabled) return;
    if (action === "rename" && folder) start("project", folder.id, folder.name);
    else if (action === "book") start("book");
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
      } else if (edit.kind === "book" && home) {
        if (await onCreateBook(draft, home)) setEdit(undefined);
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
      {edit.kind === "book" && !edit.id && !folder && (
        <select
          aria-label={t("Project")}
          value={home}
          disabled={disabled}
          onChange={(e) => setTarget(e.target.value)}
        >
          {bookState.folders.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      )}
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
      {edit.kind === "book" && <EmojiPicker name={draft} change={setDraft} />}
    </form>
  );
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
        {folder && !single && (
          <nav className="library-crumbs" aria-label={t("Location")}>
            <button onClick={onHome}>{t("Home")}</button>
            <Icon name="right" size={18} />
            <span aria-current="page">{folder.name}</span>
          </nav>
        )}
        <h1 ref={heading} tabIndex={-1}>
          {view === "project" && folder ? folder.name : t("Home")}
        </h1>
        {newcomer && (
          <p>
            {t(
              "Import an exercise from a PDF, answer it on the same sheet, then export it.",
            )}
          </p>
        )}
        <div className="library-actions">
          {newcomer && (
            <button
              className="library-primary"
              disabled={disabled}
              onClick={() => {
                setPending(true);
                void onSample().finally(() => setPending(false));
              }}
            >
              <Icon name="pencil" size={18} />
              {t("Try with an exercise")}
            </button>
          )}
          <button
            className={newcomer ? undefined : "library-primary"}
            disabled={disabled}
            onClick={() => start("book")}
          >
            <Icon name="plus" size={18} />
            {t("New book")}
          </button>
          {folder && !single ? (
            <>
              <button
                disabled={disabled}
                onClick={() => start("project", folder.id, folder.name)}
              >
                <Icon name="edit" size={18} />
                {t("Rename project")}
              </button>
              <button
                className="library-danger"
                disabled={disabled}
                onClick={() => {
                  setEdit(undefined);
                  setDeleting(folder.id);
                }}
              >
                <Icon name="trash" size={18} />
                {t("Delete project")}
              </button>
            </>
          ) : (
            <>
              <button disabled={disabled} onClick={onImport}>
                <Icon name="import" size={18} />
                {t("Import a file")}
              </button>
              <button disabled={disabled} onClick={() => start("project")}>
                <Icon name="folder" size={18} />
                {t("New project")}
              </button>
            </>
          )}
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
                  >
                    <BookPreview
                      cache={cache}
                      book={book}
                      page={
                        book.id === bookState.projectId ? coverPage : undefined
                      }
                    />
                    <strong>
                      <BookIcon name={book.name} />
                      <span>
                        {splitBookName(book.name).text}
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
                      data-on={book.favorite || undefined}
                      aria-label={
                        book.favorite
                          ? t("Remove {name} from favorites", {
                              name: book.name,
                            })
                          : t("Add {name} to favorites", { name: book.name })
                      }
                      title={
                        book.favorite
                          ? t("Remove from favorites")
                          : t("Add to favorites")
                      }
                      onClick={() =>
                        bookState.markFavorite(book.id, !book.favorite)
                      }
                    >
                      <Icon name="star" size={18} />
                    </button>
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
                      onClick={() => void deleteBook(book.id)}
                    >
                      <Icon name="trash" size={18} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p>{t("This project has no books yet.")}</p>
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
