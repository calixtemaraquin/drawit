import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type FormEvent,
  type RefObject,
} from "react";
import { Brand } from "./Brand";
import { Icon } from "./icons";
import type { useDrawing } from "./useDrawing";
import shelf from "./art/shelf.webp";
import moss from "./art/moss.webp";
import rust from "./art/rust.webp";
import ink from "./art/ink.webp";
import "./home.css";

export type LibraryAction = "create" | "rename";

type Props = {
  drawing: ReturnType<typeof useDrawing>;
  view: "home" | "project";
  folderId: string | null;
  onHome: () => void;
  onCommands: () => void;
  onSettings: () => void;
  commandShortcut: string;
  actionRef: RefObject<((action: LibraryAction) => void) | null>;
  onProject: (id: string) => void;
  onOpenBook: (id: string) => void;
  onCreateBook: (name: string, folderId: string) => Promise<boolean>;
};
type Edit = { kind: "project" | "book"; id: string };
const covers = [moss, rust, ink];
const countOf = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? "" : "s"}`;

export default function LibraryHome({
  drawing: d,
  view,
  folderId,
  onHome,
  onCommands,
  onSettings,
  commandShortcut,
  actionRef,
  onProject,
  onOpenBook,
  onCreateBook,
}: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [edit, setEdit] = useState<Edit | null>(null);
  const [draft, setDraft] = useState("");
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const folder =
    view === "project"
      ? d.folders.find((item) => item.id === folderId)
      : undefined;
  const books = folder
    ? d.library.filter((book) => book.folderId === folder.id)
    : [];
  const active = d.library.find((book) => book.id === d.projectId);
  const disabled = pending || d.loading;

  useEffect(() => {
    heading.current?.focus();
    setEdit(null);
    setCreating(false);
    setDeleting(null);
  }, [view, folderId]);

  function create() {
    setDraft("");
    setEdit(null);
    setDeleting(null);
    setCreating(true);
  }

  function rename(kind: Edit["kind"], id: string, name: string) {
    setDraft(name);
    setCreating(false);
    setDeleting(null);
    setEdit({ kind, id });
  }

  useImperativeHandle(actionRef, () => (action: LibraryAction) => {
    if (disabled) return;
    if (action === "create") create();
    else if (folder) rename("project", folder.id, folder.name);
  });

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (disabled || !draft.trim()) return;
    setPending(true);
    try {
      if (edit) {
        const saved =
          edit.kind === "book"
            ? await d.renameBook(edit.id, draft)
            : await d.renameFolder(edit.id, draft);
        if (saved) setEdit(null);
      } else if (folder) {
        if (await onCreateBook(draft, folder.id)) setCreating(false);
      } else {
        const id = await d.createFolder(draft);
        if (id) onProject(id);
      }
    } finally {
      setPending(false);
    }
  }

  function nameForm(label: string, action: string) {
    return (
      <form className="library-form" onSubmit={(event) => void submit(event)}>
        <input
          autoFocus
          required
          aria-label={label}
          placeholder={label}
          value={draft}
          maxLength={60}
          onChange={(event) => setDraft(event.target.value)}
          disabled={disabled}
        />
        <button
          className="command-launch"
          onClick={onCommands}
          aria-label="Command palette"
          title={
            commandShortcut
              ? `Command palette (${commandShortcut})`
              : "Command palette"
          }
        >
          <Icon name="search" size={17} />
        </button>
        <button
          type="button"
          className="settings-launch"
          onClick={onSettings}
          aria-label="Settings"
          title="Settings"
        >
          <Icon name="settings" size={17} />
        </button>
        <button
          className="library-primary"
          disabled={disabled || !draft.trim()}
        >
          {action}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            setEdit(null);
            setCreating(false);
          }}
        >
          Cancel
        </button>
      </form>
    );
  }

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
        <nav className="library-crumbs" aria-label="Location">
          <button
            onClick={onHome}
            aria-current={view === "home" ? "page" : undefined}
          >
            Library
          </button>
          {folder && (
            <>
              <Icon name="right" size={13} />
              <span aria-current="page">{folder.name}</span>
            </>
          )}
        </nav>
        <button
          className="library-primary"
          disabled={disabled || !active}
          onClick={() => active && onOpenBook(active.id)}
        >
          <Icon name="pencil" size={18} /> Resume drawing
        </button>
      </header>

      <div className="library-layout">
        <aside className="library-sidebar" aria-label="Project navigation">
          <div className="library-sidebar-heading">
            <h2>Projects</h2>
          </div>
          <nav aria-label="Projects">
            {d.folders.map((item) => (
              <button
                key={item.id}
                onClick={() => onProject(item.id)}
                disabled={pending}
                aria-current={folder?.id === item.id ? "page" : undefined}
              >
                <Icon name="folder" size={17} /> <span>{item.name}</span>
              </button>
            ))}
          </nav>
          <small>Stored on this device</small>
        </aside>

        <main className="library-content">
          <div className="library-title">
            <div>
              <h1 ref={heading} tabIndex={-1}>
                {view === "home"
                  ? "Library"
                  : (folder?.name ?? "Project unavailable")}
              </h1>
              <p>
                {view === "home"
                  ? countOf(d.folders.length, "project")
                  : countOf(books.length, "book")}
              </p>
            </div>
            {folder && (
              <button
                disabled={disabled}
                onClick={() => rename("project", folder.id, folder.name)}
              >
                <Icon name="edit" size={16} /> Rename project
              </button>
            )}
            {(view === "home" || folder) && (
              <button
                className="library-primary"
                onClick={create}
                disabled={disabled}
              >
                <Icon name="plus" size={17} />{" "}
                {folder ? "New book" : "New project"}
              </button>
            )}
          </div>

          {creating &&
            nameForm(
              folder ? "Book name" : "Project name",
              folder ? "Create book" : "Create project",
            )}
          {edit?.kind === "project" && nameForm("Project name", "Save name")}

          {view === "home" ? (
            <div className="library-overview">
              <div>
                <ul className="project-list">
                  {d.folders.map((item) => (
                    <li key={item.id}>
                      <button
                        onClick={() => onProject(item.id)}
                        disabled={pending}
                      >
                        <Icon name="folder" size={21} />
                        <strong>{item.name}</strong>
                        <small>
                          {countOf(
                            d.library.filter(
                              (book) => book.folderId === item.id,
                            ).length,
                            "book",
                          )}
                        </small>
                        <Icon name="right" size={15} />
                      </button>
                    </li>
                  ))}
                </ul>
                {active && (
                  <p className="library-recent">
                    Last open <strong>{active.name}</strong>
                  </p>
                )}
              </div>
              <img className="library-photo" src={shelf} alt="" />
            </div>
          ) : folder ? (
            books.length ? (
              <ul className="book-shelf">
                {books.map((book, index) => (
                  <li key={book.id}>
                    <button
                      className="book-pick"
                      aria-label={`Open ${book.name}`}
                      disabled={disabled}
                      onClick={() => onOpenBook(book.id)}
                    >
                      <img
                        src={covers[(books.length - 1 - index) % covers.length]}
                        alt=""
                      />
                      <strong>{book.name}</strong>
                    </button>
                    <div className="book-details">
                      <small>{countOf(book.pageCount, "sheet")}</small>
                      <button
                        className="library-icon-button"
                        title="Rename book"
                        aria-label={`Rename ${book.name}`}
                        disabled={disabled}
                        onClick={() => rename("book", book.id, book.name)}
                      >
                        <Icon name="edit" size={16} />
                      </button>
                      <button
                        className="library-icon-button"
                        title="Delete book"
                        aria-label={`Delete ${book.name}`}
                        disabled={disabled}
                        onClick={() => {
                          setEdit(null);
                          setDeleting(book.id);
                        }}
                      >
                        <Icon name="trash" size={16} />
                      </button>
                    </div>
                    {edit?.id === book.id && nameForm("Book name", "Save name")}
                    {deleting === book.id && (
                      <div className="book-confirm">
                        <p>Delete this book and its sheets?</p>
                        <button
                          disabled={pending}
                          onClick={() => setDeleting(null)}
                        >
                          Cancel
                        </button>
                        <button
                          className="library-danger"
                          disabled={disabled}
                          onClick={async () => {
                            setPending(true);
                            try {
                              if (await d.removeProject(book.id))
                                setDeleting(null);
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
                      if (await d.deleteFolder(folder.id)) onHome();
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
            <button onClick={onHome}>Back to library</button>
          )}
        </main>
      </div>
    </div>
  );
}
