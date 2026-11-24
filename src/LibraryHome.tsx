import { useEffect, useRef, useState, type FormEvent } from "react";
import { Icon } from "./icons";
import type { useDrawing } from "./useDrawing";
import "./home.css";

type Drawing = ReturnType<typeof useDrawing>;
type Props = {
  drawing: Drawing;
  view: "home" | "project";
  folderId: string | null;
  onHome: () => void;
  onProject: (id: string) => void;
  onOpenBook: (id: string) => void;
  onCreateBook: (name: string, folderId: string) => Promise<boolean>;
};
const date = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
});

export default function LibraryHome({
  drawing: d,
  view,
  folderId,
  onHome,
  onProject,
  onOpenBook,
  onCreateBook,
}: Props) {
  const root = useRef<HTMLDivElement>(null);
  const [newProject, setNewProject] = useState("");
  const [newBook, setNewBook] = useState("");
  const [editingProject, setEditingProject] = useState(false);
  const [projectDraft, setProjectDraft] = useState("");
  const [editingBook, setEditingBook] = useState<string | null>(null);
  const [bookDraft, setBookDraft] = useState("");
  const [deletingBook, setDeletingBook] = useState<string | null>(null);
  const folder = d.folders.find((item) => item.id === folderId);
  const books = d.library.filter((item) => item.folderId === folderId);

  useEffect(() => root.current?.focus(), [view]);
  useEffect(() => {
    setEditingProject(false);
    setEditingBook(null);
    setDeletingBook(null);
  }, [folderId]);

  async function createFolder(event: FormEvent) {
    event.preventDefault();
    const id = await d.createFolder(newProject);
    if (id) {
      setNewProject("");
      onProject(id);
    }
  }
  async function saveProjectName(event: FormEvent) {
    event.preventDefault();
    if (!folder) return;
    if (await d.renameFolder(folder.id, projectDraft)) setEditingProject(false);
  }
  async function saveBookName(event: FormEvent, id: string) {
    event.preventDefault();
    if (await d.renameBook(id, bookDraft)) setEditingBook(null);
  }

  return (
    <div
      ref={root}
      tabIndex={-1}
      className="library-home"
      onKeyDown={(event) => event.stopPropagation()}
    >
      <header className="home-header">
        <button
          className="home-brand"
          onClick={onHome}
          aria-label="Accueil Drawit"
        >
          <Icon name="pencil" size={27} />
          <span>
            drawit<span className="brand-dot">.</span>
          </span>
        </button>
        <nav className="home-crumbs" aria-label="Emplacement">
          <button
            onClick={onHome}
            aria-current={view === "home" ? "page" : undefined}
          >
            <Icon name="home" size={17} /> Accueil
          </button>
          {view === "project" && folder && (
            <>
              <Icon name="right" size={14} />
              <span aria-current="page">{folder.name}</span>
            </>
          )}
        </nav>
        <button
          className="home-resume"
          onClick={() => onOpenBook(d.projectId)}
          disabled={d.loading || !d.library.length}
        >
          Reprendre le dessin <Icon name="right" size={16} />
        </button>
      </header>

      <main className="home-content">
        {view === "home" ? (
          <>
            <section className="home-hero">
              <div>
                <span className="home-kicker">Votre atelier</span>
                <h1>Chaque idée trouve sa place.</h1>
                <p>
                  Organisez vos projets en livres, puis donnez un nom à chaque
                  feuille. Votre travail reste ici, prêt à reprendre.
                </p>
                <div className="home-stat">
                  <span>
                    {d.folders.length} projet{d.folders.length > 1 ? "s" : ""}
                  </span>
                  <span>
                    {d.library.length} livre{d.library.length > 1 ? "s" : ""}
                  </span>
                </div>
              </div>
              <div className="home-books-art" aria-hidden="true">
                <span className="art-sheet art-sheet-one" />
                <span className="art-sheet art-sheet-two" />
                <span className="art-book art-book-blue" />
                <span className="art-book art-book-pink" />
                <span className="art-book art-book-yellow" />
                <span className="art-pencil">
                  <Icon name="pencil" size={77} />
                </span>
              </div>
            </section>
            <section className="home-section">
              <div className="home-section-heading">
                <div>
                  <span className="home-kicker">01 / Organiser</span>
                  <h2>Mes projets</h2>
                </div>
                <span>Choisissez un projet pour voir ses livres.</span>
              </div>
              <div className="project-grid">
                <form
                  className="new-project-card"
                  onSubmit={(event) => void createFolder(event)}
                >
                  <span className="new-card-icon">
                    <Icon name="plus" size={24} />
                  </span>
                  <strong>Nouveau projet</strong>
                  <p>Un espace pour rassembler plusieurs livres.</p>
                  <input
                    value={newProject}
                    onChange={(event) => setNewProject(event.target.value)}
                    maxLength={60}
                    placeholder="Nom du projet"
                    aria-label="Nom du nouveau projet"
                    disabled={d.loading}
                  />
                  <button className="primary-button" disabled={d.loading}>
                    Créer le projet
                  </button>
                </form>
                {d.folders.map((item, index) => {
                  const count = d.library.filter(
                    (book) => book.folderId === item.id,
                  ).length;
                  return (
                    <button
                      className={`project-card project-color-${index % 4}`}
                      key={item.id}
                      onClick={() => onProject(item.id)}
                    >
                      <span className="project-card-art" aria-hidden="true">
                        <span />
                        <span />
                        <span />
                      </span>
                      <span className="project-card-copy">
                        <strong>{item.name}</strong>
                        <small>
                          {count} livre{count > 1 ? "s" : ""} · Modifié le{" "}
                          {date.format(item.updatedAt)}
                        </small>
                      </span>
                      <Icon name="right" size={19} />
                    </button>
                  );
                })}
              </div>
            </section>
          </>
        ) : folder ? (
          <>
            <section className="project-heading">
              <button className="back-home" onClick={onHome}>
                <Icon name="left" size={17} /> Tous les projets
              </button>
              <div className="project-heading-main">
                <div>
                  <span className="home-kicker">
                    Projet / {books.length} livre{books.length > 1 ? "s" : ""}
                  </span>
                  {editingProject ? (
                    <form
                      className="rename-project-form"
                      onSubmit={(event) => void saveProjectName(event)}
                    >
                      <input
                        autoFocus
                        value={projectDraft}
                        onChange={(event) =>
                          setProjectDraft(event.target.value)
                        }
                        maxLength={60}
                        aria-label="Nouveau nom du projet"
                      />
                      <button className="primary-button">Enregistrer</button>
                    </form>
                  ) : (
                    <h1>{folder.name}</h1>
                  )}
                  <p>
                    Ouvrez un livre pour dessiner, annoter et parcourir ses
                    feuilles.
                  </p>
                </div>
                {!editingProject && (
                  <button
                    className="secondary-button"
                    onClick={() => {
                      setProjectDraft(folder.name);
                      setEditingProject(true);
                    }}
                  >
                    <Icon name="edit" size={16} /> Renommer
                  </button>
                )}
              </div>
            </section>
            <section className="home-section">
              <div className="home-section-heading">
                <div>
                  <span className="home-kicker">02 / Composer</span>
                  <h2>Les livres du projet</h2>
                </div>
                <span>Chaque livre contient ses propres feuilles.</span>
              </div>
              <div className="book-grid">
                <form
                  className="new-book-card"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void onCreateBook(newBook, folder.id).then((created) => {
                      if (created) setNewBook("");
                    });
                  }}
                >
                  <span className="new-card-icon">
                    <Icon name="plus" size={24} />
                  </span>
                  <strong>Ajouter un livre</strong>
                  <p>Commencez avec une première feuille vierge.</p>
                  <input
                    value={newBook}
                    onChange={(event) => setNewBook(event.target.value)}
                    maxLength={60}
                    placeholder="Nom du livre"
                    aria-label="Nom du nouveau livre"
                    disabled={d.loading}
                  />
                  <button className="primary-button" disabled={d.loading}>
                    Créer le livre
                  </button>
                </form>
                {books.map((book, index) => (
                  <article className="book-card" key={book.id}>
                    <button
                      className={`book-cover book-cover-${index % 4}`}
                      onClick={() => onOpenBook(book.id)}
                      aria-label={`Ouvrir ${book.name}`}
                    >
                      <span className="book-cover-spine" />
                      <Icon name="books" size={29} />
                      <span className="book-cover-lines" />
                    </button>
                    {editingBook === book.id ? (
                      <form
                        className="book-rename"
                        onSubmit={(event) => void saveBookName(event, book.id)}
                      >
                        <input
                          autoFocus
                          value={bookDraft}
                          onChange={(event) => setBookDraft(event.target.value)}
                          maxLength={60}
                          aria-label={`Nouveau nom de ${book.name}`}
                        />
                        <button className="primary-button">OK</button>
                      </form>
                    ) : (
                      <strong>{book.name}</strong>
                    )}
                    <small>
                      {book.pageCount} feuille{book.pageCount > 1 ? "s" : ""} ·{" "}
                      {date.format(book.updatedAt)}
                    </small>
                    <div className="book-actions">
                      <button onClick={() => onOpenBook(book.id)}>
                        Ouvrir <Icon name="right" size={15} />
                      </button>
                      <button
                        aria-label={`Renommer ${book.name}`}
                        onClick={() => {
                          setEditingBook(book.id);
                          setBookDraft(book.name);
                        }}
                      >
                        <Icon name="edit" size={16} />
                      </button>
                      <button
                        aria-label={`Supprimer ${book.name}`}
                        onClick={() => setDeletingBook(book.id)}
                      >
                        <Icon name="trash" size={16} />
                      </button>
                    </div>
                    {deletingBook === book.id && (
                      <div className="book-delete-confirm">
                        <span>Supprimer ce livre et ses feuilles ?</span>
                        <button onClick={() => setDeletingBook(null)}>
                          Annuler
                        </button>
                        <button
                          onClick={() => {
                            void d.removeProject(book.id).then((removed) => {
                              if (removed) setDeletingBook(null);
                            });
                          }}
                        >
                          Supprimer
                        </button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
              {books.length === 0 && (
                <button
                  className="delete-empty-project"
                  onClick={() => {
                    void d.deleteFolder(folder.id).then((deleted) => {
                      if (deleted) onHome();
                    });
                  }}
                >
                  <Icon name="trash" size={15} /> Supprimer ce projet vide
                </button>
              )}
            </section>
          </>
        ) : (
          <div className="home-missing">
            Ce projet n’est plus disponible.{" "}
            <button onClick={onHome}>Retour à l’accueil</button>
          </div>
        )}
      </main>
    </div>
  );
}
