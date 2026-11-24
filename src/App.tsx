import { useEffect, useRef, useState } from "react";
import { Icon, type IconName } from "./icons";
import { useDrawing, type Tool } from "./useDrawing";

const COLORS = [
  "#26324b",
  "#4264e8",
  "#8b62c2",
  "#d96572",
  "#df9357",
  "#e9bd45",
  "#4f9978",
  "#4b9eb0",
  "#8f9aaf",
  "#ffffff",
];
const TOOLS: { id: Tool; icon: IconName; label: string; key: string }[] = [
  { id: "select", icon: "cursor", label: "Sélection", key: "V" },
  { id: "hand", icon: "hand", label: "Déplacer la vue", key: "H" },
  { id: "pencil", icon: "pencil", label: "Crayon", key: "B" },
  { id: "marker", icon: "marker", label: "Surligneur", key: "M" },
  { id: "eraser", icon: "eraser", label: "Gomme", key: "E" },
  { id: "rectangle", icon: "rectangle", label: "Rectangle", key: "R" },
  { id: "ellipse", icon: "circle", label: "Ellipse", key: "O" },
  { id: "text", icon: "text", label: "Texte", key: "T" },
];
type Menu = "export" | "sheets" | "table" | null;
const SHORT_DATE = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
});

function IconButton({
  icon,
  label,
  onClick,
  disabled,
  active,
}: {
  icon: IconName;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      className={`icon-button ${active ? "active" : ""}`}
      title={label}
      aria-label={label}
      aria-pressed={active}
      onClick={onClick}
      disabled={disabled}
    >
      <Icon name={icon} size={18} />
    </button>
  );
}

export default function App() {
  const d = useDrawing();
  const [menu, setMenu] = useState<Menu>(null);
  const [grid, setGrid] = useState(false);
  const [help, setHelp] = useState(false);
  const [uiHidden, setUiHidden] = useState(false);
  const [settingsCollapsed, setSettingsCollapsed] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [newProjectName, setNewProjectName] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [tableEditorOpen, setTableEditorOpen] = useState(false);
  const [tableDraft, setTableDraft] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const [rows, setRows] = useState(3);
  const [columns, setColumns] = useState(3);
  const helpDialog = useRef<HTMLDialogElement>(null);
  const libraryDialog = useRef<HTMLDialogElement>(null);
  const tableDialog = useRef<HTMLDialogElement>(null);
  const importInput = useRef<HTMLInputElement>(null);
  const currentIndex = d.pages.findIndex((page) => page.id === d.activePage);
  const currentPage = d.pages[currentIndex];
  const currentTool = TOOLS.find((tool) => tool.id === d.tool)!;
  const erasing = d.tool === "eraser";
  const isShape =
    d.tool === "rectangle" ||
    d.tool === "ellipse" ||
    ["rect", "ellipse", "circle"].includes(
      d.selected?.type.toLowerCase() || "",
    );
  const empty = !d.objects.length && !currentPage?.document && !d.loading;
  const toggleMenu = (next: Exclude<Menu, null>) =>
    setMenu((current) => (current === next ? null : next));

  useEffect(() => {
    if (help) helpDialog.current?.showModal();
  }, [help]);
  useEffect(() => {
    if (libraryOpen && !libraryDialog.current?.open)
      libraryDialog.current?.showModal();
  }, [libraryOpen]);
  useEffect(() => {
    if (tableEditorOpen && !tableDialog.current?.open)
      tableDialog.current?.showModal();
  }, [tableEditorOpen]);
  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (
        target.closest(
          'input, textarea, select, dialog, [contenteditable="true"]',
        )
      )
        return;
      if (event.key === "?") {
        event.preventDefault();
        setMenu(null);
        setHelp(true);
      }
      if (event.key === "Escape") setMenu(null);
      if (
        event.key === "Tab" &&
        !event.shiftKey &&
        (uiHidden || target === document.body || target.tagName === "CANVAS")
      ) {
        event.preventDefault();
        setMenu(null);
        setUiHidden((hidden) => !hidden);
      }
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [uiHidden]);

  function openImport() {
    if (!d.loading) importInput.current?.click();
  }
  async function importFile(file: File) {
    if (/\.pdf$/i.test(file.name) || file.type === "application/pdf")
      await d.importPdf(file);
    else if (/\.json$/i.test(file.name)) await d.importProject(file);
    else if (file.type.startsWith("image/")) await d.importImage(file);
    else d.notify("Choisissez un PDF, une image ou un projet .drawit.json.");
  }
  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      d.notify("Le plein écran est indisponible. Essayez F11.");
    }
  }
  function openTableEditor() {
    if (!d.selectedTable) return;
    setTableDraft([...d.selectedTable.cells]);
    setMenu(null);
    setTableEditorOpen(true);
  }

  return (
    <div
      className={`app ${uiHidden ? "hide-controls" : ""} ${settingsCollapsed ? "settings-collapsed" : ""}`}
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes("Files")) {
          event.preventDefault();
          setDragging(true);
        }
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node))
          setDragging(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        const file = event.dataTransfer.files[0];
        if (file) void importFile(file);
      }}
    >
      <input
        ref={importInput}
        data-testid="import-file"
        type="file"
        accept="application/pdf,image/png,image/jpeg,image/webp,image/svg+xml,.json"
        hidden
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          if (file) void importFile(file);
          event.currentTarget.value = "";
        }}
      />

      {!uiHidden && (
        <>
          <header className="app-header">
            <div className="brand">
              <span className="brand-mark">
                <Icon name="pencil" size={22} />
              </span>
              <span>
                drawit<span className="brand-dot">.</span>
              </span>
            </div>
            <div className="project-info">
              <input
                value={d.name}
                maxLength={60}
                onChange={(event) => d.rename(event.target.value)}
                aria-label="Nom du carnet"
                disabled={d.loading}
              />
              <span
                className={`save-status ${d.saveState.startsWith("Sauvegardé") ? "saved" : ""}`}
                title={d.saveState}
              >
                <span />
                {d.saveState.startsWith("Sauvegardé")
                  ? "Enregistré sur cet appareil"
                  : d.saveState}
              </span>
            </div>
            <div className="header-actions">
              <button
                className="secondary-button library-button"
                onClick={() => {
                  setMenu(null);
                  setLibraryOpen(true);
                }}
                aria-label="Mes carnets"
                title="Mes carnets"
                disabled={d.loading}
              >
                <Icon name="books" size={18} />
                <span>Mes carnets</span>
              </button>
              <button
                className="secondary-button import-button"
                onClick={openImport}
                disabled={d.loading}
              >
                <Icon name="import" size={17} />
                <span>Importer un document</span>
              </button>
              <div className="export-anchor">
                <button
                  className="primary-button"
                  onClick={() => toggleMenu("export")}
                  aria-expanded={menu === "export"}
                  disabled={d.loading}
                >
                  <Icon name="download" size={17} />
                  <span>Exporter</span>
                  <Icon name="chevron" size={14} />
                </button>
                {menu === "export" && (
                  <section
                    className="popover export-popover"
                    aria-label="Exporter le carnet"
                  >
                    <h2>Emportez vos idées</h2>
                    <button
                      className="menu-item"
                      onClick={() => {
                        void d.exportPdf();
                        setMenu(null);
                      }}
                    >
                      <Icon name="page" />
                      <span>
                        Tout le carnet en PDF
                        <small>Documents et annotations réunis</small>
                      </span>
                    </button>
                    <button
                      className="menu-item"
                      onClick={() => {
                        void d.exportPng();
                        setMenu(null);
                      }}
                    >
                      <Icon name="image" />
                      <span>
                        Cette feuille en PNG
                        <small>Une image prête à partager</small>
                      </span>
                    </button>
                    <div className="menu-separator" />
                    <button
                      className="menu-item"
                      onClick={() => {
                        d.exportProject();
                        setMenu(null);
                      }}
                    >
                      <Icon name="folder" />
                      <span>
                        Projet Drawit
                        <small>Pour continuer à modifier plus tard</small>
                      </span>
                      <kbd>⌃ S</kbd>
                    </button>
                  </section>
                )}
              </div>
            </div>
          </header>

          <aside className="studio-sidebar" aria-label="Outils et réglages">
            <div
              className="tool-rail"
              role="toolbar"
              aria-label="Outils de dessin"
              aria-orientation="vertical"
            >
              {TOOLS.map((tool, index) => (
                <button
                  type="button"
                  key={tool.id}
                  className={`tool-button ${d.tool === tool.id ? "selected" : ""} ${index === 2 || index === 5 ? "tool-section-start" : ""}`}
                  onClick={() => {
                    d.setTool(tool.id);
                    setMenu(null);
                  }}
                  aria-label={`${tool.label} (${tool.key})`}
                  aria-pressed={d.tool === tool.id}
                  disabled={d.loading}
                  title={`${tool.label} (${tool.key})`}
                >
                  <Icon name={tool.icon} size={21} />
                  <span className="tool-tooltip">
                    {tool.label}
                    <kbd>{tool.key}</kbd>
                  </span>
                </button>
              ))}
              <div className="table-anchor">
                <button
                  type="button"
                  className={`tool-button ${menu === "table" ? "selected" : ""}`}
                  aria-label="Créer un tableau"
                  aria-expanded={menu === "table"}
                  onClick={() => toggleMenu("table")}
                  disabled={d.loading}
                >
                  <Icon name="table" size={21} />
                  <span className="tool-tooltip">Tableau</span>
                </button>
                {menu === "table" && (
                  <section
                    className="popover table-popover"
                    aria-label="Créer un tableau"
                  >
                    <h2>Un tableau, tout simplement</h2>
                    <div className="table-inputs">
                      <label>
                        Lignes
                        <input
                          type="number"
                          min="1"
                          max="12"
                          value={rows}
                          onChange={(e) =>
                            setRows(
                              Math.max(
                                1,
                                Math.min(12, Number(e.target.value) || 1),
                              ),
                            )
                          }
                        />
                      </label>
                      <label>
                        Colonnes
                        <input
                          type="number"
                          min="1"
                          max="8"
                          value={columns}
                          onChange={(e) =>
                            setColumns(
                              Math.max(
                                1,
                                Math.min(8, Number(e.target.value) || 1),
                              ),
                            )
                          }
                        />
                      </label>
                    </div>
                    <div
                      className="table-preview"
                      style={{ gridTemplateColumns: `repeat(${columns},1fr)` }}
                    >
                      {Array.from({ length: rows * columns }, (_, i) => (
                        <span key={i} />
                      ))}
                    </div>
                    <button
                      className="primary-button full-width"
                      onClick={() => {
                        d.addTable(rows, columns);
                        setMenu(null);
                      }}
                    >
                      Ajouter le tableau
                    </button>
                  </section>
                )}
              </div>
              <button
                type="button"
                className="tool-button settings-toggle tool-section-start"
                onClick={() => {
                  setSettingsCollapsed((collapsed) => !collapsed);
                  setMenu(null);
                }}
                aria-label={
                  settingsCollapsed
                    ? "Afficher les réglages"
                    : "Masquer les réglages"
                }
                aria-expanded={!settingsCollapsed}
                aria-controls="tool-settings"
                title={
                  settingsCollapsed
                    ? "Afficher les réglages"
                    : "Masquer les réglages"
                }
              >
                <Icon
                  name={settingsCollapsed ? "panelOpen" : "panelClose"}
                  size={19}
                />
                <span className="tool-tooltip">
                  {settingsCollapsed
                    ? "Afficher les réglages"
                    : "Masquer les réglages"}
                </span>
              </button>
            </div>
            <section
              id="tool-settings"
              className="tool-settings"
              aria-label="Réglages de l’outil"
              hidden={settingsCollapsed}
            >
              <div className="settings-title">
                <h1>{currentTool.label}</h1>
                <kbd>{currentTool.key}</kbd>
              </div>
              <p className="tool-description">
                {erasing
                  ? "Effacez juste ce qu’il faut."
                  : d.tool === "marker"
                    ? "Faites ressortir l’essentiel."
                    : d.tool === "pencil"
                      ? "Laissez vos idées prendre forme."
                      : d.tool === "select"
                        ? "Déplacez, ajustez, composez."
                        : d.tool === "hand"
                          ? "Explorez votre feuille."
                          : d.tool === "text"
                            ? "Cliquez pour poser vos mots."
                            : "Une forme, mille possibilités."}
              </p>
              {d.selectedTable && (
                <button className="table-edit-button" onClick={openTableEditor}>
                  <Icon name="table" size={17} />
                  Remplir les cases
                </button>
              )}
              {erasing ? (
                <>
                  <div className="brush-preview eraser-preview">
                    <Icon name="eraser" size={56} />
                  </div>
                  <label className="range-label">
                    Diamètre<span>{d.eraserSize} px</span>
                    <input
                      type="range"
                      min="4"
                      max="120"
                      step="1"
                      value={d.eraserSize}
                      onChange={(e) => d.setEraserSize(Number(e.target.value))}
                      aria-label="Taille de la gomme"
                    />
                  </label>
                  <div className="size-presets">
                    {[12, 28, 60, 100].map((size) => (
                      <button
                        key={size}
                        className={d.eraserSize === size ? "active" : ""}
                        onClick={() => d.setEraserSize(size)}
                        aria-label={`Gomme de ${size} pixels`}
                      >
                        {size}
                      </button>
                    ))}
                  </div>
                  <p className="settings-note">
                    Suivez la trace, puis relâchez pour effacer. Le fond PDF
                    reste intact.
                  </p>
                  <div className="shortcut-tip">
                    <kbd>[</kbd>
                    <kbd>]</kbd>
                    <span>Changer la taille</span>
                  </div>
                </>
              ) : (
                <>
                  <div className="brush-preview">
                    <svg
                      width="150"
                      height="66"
                      viewBox="0 0 150 66"
                      aria-hidden="true"
                    >
                      <path
                        d="M14 44 C34 50 38 12 60 25 S91 54 103 32 S124 13 137 24"
                        fill="none"
                        stroke={d.color}
                        strokeWidth={
                          d.tool === "marker"
                            ? Math.max(12, d.strokeWidth * 4)
                            : d.strokeWidth
                        }
                        strokeLinecap="round"
                        opacity={d.tool === "marker" ? 0.35 : 1}
                      />
                    </svg>
                  </div>
                  <label className="range-label">
                    Épaisseur<span>{d.strokeWidth} px</span>
                    <input
                      type="range"
                      min="1"
                      max="40"
                      value={d.strokeWidth}
                      onChange={(e) => d.changeWidth(Number(e.target.value))}
                      aria-label="Épaisseur du trait"
                    />
                  </label>
                  <div className="size-presets">
                    {[1, 3, 8, 16].map((size) => (
                      <button
                        key={size}
                        className={d.strokeWidth === size ? "active" : ""}
                        onClick={() => d.changeWidth(size)}
                        aria-label={`Trait de ${size} pixels`}
                      >
                        <span
                          style={{
                            width: Math.min(size, 13),
                            height: Math.min(size, 13),
                          }}
                        />
                      </button>
                    ))}
                  </div>
                  <div className="settings-heading">
                    Couleur
                    <span className="color-code">{d.color.toUpperCase()}</span>
                  </div>
                  <div className="color-palette">
                    {COLORS.map((color) => (
                      <button
                        key={color}
                        className={`swatch ${d.color === color ? "selected" : ""}`}
                        style={{ background: color }}
                        onClick={() => d.changeColor(color)}
                        aria-label={`Couleur ${color}`}
                        aria-pressed={d.color === color}
                      >
                        {d.color === color && (
                          <Icon
                            name="check"
                            size={13}
                            style={{
                              color:
                                color === "#ffffff" || color === "#e9bd45"
                                  ? "#26324b"
                                  : "#ffffff",
                            }}
                          />
                        )}
                      </button>
                    ))}
                  </div>
                  <label className="custom-color">
                    <Icon name="plus" size={14} />
                    <span>Une autre couleur</span>
                    <input
                      type="color"
                      value={d.color}
                      onChange={(event) => d.changeColor(event.target.value)}
                      aria-label="Couleur personnalisée"
                    />
                  </label>
                  {isShape && (
                    <div className="segmented-control">
                      <button
                        className={!d.filled ? "active" : ""}
                        aria-pressed={!d.filled}
                        onClick={() => d.setFilled(false)}
                      >
                        Contour
                      </button>
                      <button
                        className={d.filled ? "active" : ""}
                        aria-pressed={d.filled}
                        onClick={() => d.setFilled(true)}
                      >
                        Plein
                      </button>
                    </div>
                  )}
                  {(d.tool === "pencil" || d.tool === "marker") && (
                    <div className="smoothing-settings">
                      <label className="range-label">
                        Lissage<span>{Math.round(d.smoothing * 100)} %</span>
                        <input
                          type="range"
                          min="0"
                          max="1"
                          step="0.05"
                          value={d.smoothing}
                          onChange={(e) =>
                            d.setSmoothing(Number(e.target.value))
                          }
                          aria-label="Lissage du trait"
                        />
                      </label>
                      <div className="range-extremes">
                        <span>Direct</span>
                        <span>Doux</span>
                      </div>
                    </div>
                  )}
                </>
              )}
              {d.selected && (
                <section className="selection-settings">
                  <label className="range-label">
                    Opacité<span>{d.opacity} %</span>
                    <input
                      type="range"
                      min="5"
                      max="100"
                      step="5"
                      value={d.opacity}
                      onChange={(e) => d.changeOpacity(Number(e.target.value))}
                      aria-label="Opacité de la sélection"
                    />
                  </label>
                  <div className="selection-actions">
                    <IconButton
                      icon="copy"
                      label="Dupliquer la sélection"
                      onClick={() => void d.duplicate()}
                    />
                    <IconButton
                      icon="arrowUp"
                      label="Avancer la sélection"
                      onClick={() => d.reorder(true)}
                    />
                    <IconButton
                      icon="arrowDown"
                      label="Reculer la sélection"
                      onClick={() => d.reorder(false)}
                    />
                    <IconButton
                      icon="trash"
                      label="Supprimer la sélection"
                      onClick={d.remove}
                    />
                  </div>
                </section>
              )}
              <section className={`assist-card ${d.assist ? "enabled" : ""}`}>
                <div className="assist-title">
                  <Icon name="spark" size={17} />
                  <span>Trait assisté</span>
                  <label className="switch">
                    <input
                      type="checkbox"
                      checked={d.assist}
                      onChange={(e) => d.setAssist(e.target.checked)}
                      aria-label="Activer le trait assisté"
                    />
                    <span />
                  </label>
                </div>
                <p>Vos lignes et rectangles se redressent à la fin du trait.</p>
                <span className="assist-caption">
                  Au crayon · traitement sur cet appareil
                </span>
              </section>
            </section>
          </aside>
        </>
      )}

      <main
        className="workspace"
        aria-label="Feuille de dessin"
        aria-busy={d.loading}
      >
        <div className="workspace-caption">
          <span>
            <Icon name={currentPage?.document ? "page" : "pencil"} size={13} />
            {currentPage?.name}
          </span>
          <span>
            {currentPage?.document
              ? "Document protégé · annotations libres"
              : "Votre espace, sans limites"}
          </span>
        </div>
        <div
          className={`sheet-surface ${grid ? "paper-grid" : ""} ${d.pageMotion ? `motion-${d.pageMotion}` : ""} ${d.loading ? "sheet-busy" : ""}`}
          ref={d.stageEl}
          style={
            grid
              ? {
                  backgroundSize: `${24 * d.view.zoom}px ${24 * d.view.zoom}px`,
                  backgroundPosition: `${d.view.x}px ${d.view.y}px`,
                }
              : undefined
          }
        >
          <canvas ref={d.canvasEl} aria-label="Feuille blanche interactive" />
          {currentPage?.document && (
            <div
              className="document-boundary"
              style={{
                left: d.view.x,
                top: d.view.y,
                width: currentPage.width * d.view.zoom,
                height: currentPage.height * d.view.zoom,
              }}
            />
          )}
          <div ref={d.cursorEl} className="eraser-cursor" />
          {empty && !uiHidden && (
            <div className="empty-canvas">
              <div className="empty-doodle">
                <svg
                  width="96"
                  height="64"
                  viewBox="0 0 96 64"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M8 48C24 52 20 9 41 17S39 56 60 43 69 12 87 20"
                    stroke="#a7b6e7"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                  <path
                    d="m77 9 10 11-14 2"
                    stroke="#a7b6e7"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <h2>Une idée ? C’est ici.</h2>
              <p>
                Dessinez librement, ou donnez une
                <br />
                nouvelle vie à vos documents.
              </p>
              <div className="empty-actions">
                <button onClick={openImport}>
                  <Icon name="import" size={15} />
                  Annoter un document
                </button>
                <button onClick={() => void d.createExample()}>
                  Essayer un exemple
                  <Icon name="right" size={14} />
                </button>
              </div>
            </div>
          )}
        </div>
        {d.loading && (
          <div className="operation-overlay" role="status">
            <span className="spinner" />
            <span>{d.operation || "Préparation de la feuille…"}</span>
          </div>
        )}
      </main>

      {!uiHidden && (
        <footer className="statusbar">
          <div className="history-controls">
            <IconButton
              icon="undo"
              label="Annuler (Ctrl+Z)"
              onClick={d.undo}
              disabled={!d.historyState.undo || d.loading}
            />
            <IconButton
              icon="redo"
              label="Rétablir (Ctrl+Maj+Z)"
              onClick={d.redo}
              disabled={!d.historyState.redo || d.loading}
            />
            <span className="status-divider" />
            <IconButton
              icon="help"
              label="Aide et raccourcis"
              onClick={() => setHelp(true)}
            />
          </div>
          <div className="sheet-controls">
            <IconButton
              icon="left"
              label="Feuille précédente"
              onClick={() => d.adjacentPage(-1)}
              disabled={currentIndex === 0 || d.loading}
            />
            <button
              className="sheet-picker"
              onClick={() => toggleMenu("sheets")}
              aria-expanded={menu === "sheets"}
            >
              <Icon name="layers" size={16} />
              <span>Feuilles</span>
              <span className="sheet-count">
                {currentIndex + 1} / {d.pages.length}
              </span>
              <Icon name="chevron" size={12} />
            </button>
            <IconButton
              icon="right"
              label="Feuille suivante"
              onClick={() => d.adjacentPage(1)}
              disabled={currentIndex === d.pages.length - 1 || d.loading}
            />
            <IconButton
              icon="plus"
              label="Nouvelle feuille (Ctrl+Entrée)"
              onClick={d.addPage}
              disabled={d.loading}
            />
            {menu === "sheets" && (
              <section
                className="popover sheets-popover"
                aria-label="Choisir une feuille"
              >
                <h2>
                  Votre carnet <span>{d.pages.length} feuilles</span>
                </h2>
                <label className="sheet-rename">
                  Nom de cette feuille
                  <input
                    value={currentPage?.name || ""}
                    maxLength={60}
                    onChange={(event) =>
                      d.renamePage(d.activePage, event.target.value)
                    }
                    aria-label="Nom de la feuille"
                    disabled={d.loading}
                  />
                </label>
                <div className="sheet-list">
                  {d.pages.map((page, index) => (
                    <button
                      className={`sheet-list-item ${page.id === d.activePage ? "selected" : ""}`}
                      key={page.id}
                      disabled={d.loading}
                      onClick={() => {
                        void d.switchPage(page.id);
                        setMenu(null);
                      }}
                      aria-pressed={page.id === d.activePage}
                    >
                      <Icon
                        name={page.document ? "page" : "pencil"}
                        size={16}
                      />
                      <span>{page.name}</span>
                      <small>{index + 1}</small>
                    </button>
                  ))}
                </div>
                <div className="menu-separator" />
                <button
                  className="menu-item"
                  onClick={() => {
                    void d.deletePage();
                    setMenu(null);
                  }}
                  disabled={d.loading}
                >
                  <Icon name="trash" size={16} />
                  Supprimer cette feuille
                </button>
                {d.deletedPages.length > 0 && (
                  <button
                    className="menu-item"
                    onClick={() => {
                      void d.restoreDeletedPage();
                      setMenu(null);
                    }}
                    disabled={d.loading}
                  >
                    <Icon name="undo" size={16} />
                    Récupérer la dernière feuille
                  </button>
                )}
              </section>
            )}
          </div>
          <span className="canvas-hint">
            Espace pour déplacer <span>·</span> Molette pour zoomer
          </span>
          <div className="view-controls">
            <IconButton
              icon="grid"
              label="Afficher le quadrillage"
              onClick={() => setGrid((value) => !value)}
              active={grid}
            />
            <span className="status-divider" />
            <IconButton
              icon="minus"
              label="Dézoomer"
              onClick={() => d.zoom(1 / 1.2)}
            />
            <button
              className="zoom-value"
              onClick={d.fit}
              title="Recentrer (0)"
            >
              {Math.round(d.view.zoom * 100)} %
            </button>
            <IconButton
              icon="plus"
              label="Zoomer"
              onClick={() => d.zoom(1.2)}
            />
            <IconButton
              icon="expand"
              label="Plein écran"
              onClick={() => void toggleFullscreen()}
            />
          </div>
        </footer>
      )}
      {uiHidden && (
        <button
          className="reveal-tools"
          onClick={() => setUiHidden(false)}
          aria-label="Afficher les outils (Tab)"
        >
          <Icon name="more" size={20} />
        </button>
      )}
      {menu && (
        <button
          className="menu-backdrop"
          aria-label="Fermer le menu"
          onClick={() => setMenu(null)}
        />
      )}
      {d.toast && (
        <div role="status" className="toast">
          <Icon name="check" size={16} />
          <span>{d.toast}</span>
          {d.toast.startsWith("Feuille supprimée") &&
            d.deletedPages.length > 0 && (
              <button
                onClick={() => void d.restoreDeletedPage()}
                disabled={d.loading}
              >
                Récupérer
              </button>
            )}
        </div>
      )}
      {dragging && (
        <div className="drop-overlay">
          <Icon name="import" size={40} />
          <h2>Posez votre document ici</h2>
          <p>PDF, image ou projet Drawit</p>
        </div>
      )}
      {libraryOpen && (
        <dialog
          ref={libraryDialog}
          className="library-dialog"
          aria-labelledby="library-title"
          onCancel={() => setLibraryOpen(false)}
          onClick={(event) => {
            if (event.target === event.currentTarget) setLibraryOpen(false);
          }}
        >
          <div className="dialog-heading">
            <div>
              <span className="dialog-eyebrow">Sur cet appareil</span>
              <h2 id="library-title">Mes carnets</h2>
            </div>
            <IconButton
              icon="close"
              label="Fermer les carnets"
              onClick={() => setLibraryOpen(false)}
            />
          </div>
          <p className="dialog-intro">
            Chaque carnet garde ses feuilles et ses documents. Retrouvez-les ici
            quand vous revenez.
          </p>
          <form
            className="new-project-form"
            onSubmit={(event) => {
              event.preventDefault();
              void d.createProject(newProjectName).then((created) => {
                if (created) {
                  setNewProjectName("");
                  setLibraryOpen(false);
                }
              });
            }}
          >
            <label>
              Nouveau carnet
              <input
                value={newProjectName}
                maxLength={60}
                onChange={(event) => setNewProjectName(event.target.value)}
                placeholder="Nom du carnet"
                aria-label="Nom du nouveau carnet"
                disabled={d.loading}
              />
            </label>
            <button className="primary-button" disabled={d.loading}>
              <Icon name="plus" size={17} />
              Créer
            </button>
          </form>
          <div className="library-list" aria-label="Carnets enregistrés">
            {d.library.map((entry) => (
              <div
                className={`library-entry ${entry.id === d.projectId ? "active" : ""}`}
                key={entry.id}
              >
                <button
                  className="library-entry-open"
                  onClick={() => {
                    void d.openProject(entry.id).then((opened) => {
                      if (opened) setLibraryOpen(false);
                    });
                  }}
                  disabled={d.loading}
                  aria-current={entry.id === d.projectId ? "page" : undefined}
                >
                  <span className="library-entry-icon">
                    <Icon name="books" size={22} />
                  </span>
                  <span className="library-entry-copy">
                    <strong>{entry.name}</strong>
                    <small>
                      {entry.pageCount} feuille{entry.pageCount > 1 ? "s" : ""}
                      {" · "}
                      {SHORT_DATE.format(entry.updatedAt)}
                    </small>
                  </span>
                  {entry.id === d.projectId && (
                    <span className="library-current">Ouvert</span>
                  )}
                </button>
                {confirmDelete === entry.id ? (
                  <div className="library-confirm">
                    <span>Supprimer ce carnet ?</span>
                    <button onClick={() => setConfirmDelete(null)}>
                      Annuler
                    </button>
                    <button
                      className="danger-text"
                      onClick={() => {
                        void d.removeProject(entry.id).then((removed) => {
                          if (removed) setConfirmDelete(null);
                        });
                      }}
                      disabled={d.loading}
                    >
                      Supprimer
                    </button>
                  </div>
                ) : (
                  <IconButton
                    icon="trash"
                    label={`Supprimer ${entry.name}`}
                    onClick={() => setConfirmDelete(entry.id)}
                    disabled={d.loading}
                  />
                )}
              </div>
            ))}
          </div>
          <p className="library-footnote">
            Les carnets sont enregistrés dans ce navigateur. Exportez un projet
            pour en garder une copie indépendante.
          </p>
        </dialog>
      )}
      {tableEditorOpen && d.selectedTable && (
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
              <span className="dialog-eyebrow">Tableau sélectionné</span>
              <h2 id="table-editor-title">Remplir les cases</h2>
            </div>
            <IconButton
              icon="close"
              label="Fermer le tableau"
              onClick={() => setTableEditorOpen(false)}
            />
          </div>
          <p className="dialog-intro">
            Écrivez dans chaque case. Le contenu suivra le tableau quand vous le
            déplacerez.
          </p>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              d.updateTableCells(tableDraft);
              setTableEditorOpen(false);
            }}
          >
            <div className="cell-editor-scroll">
              <div
                className="cell-editor-grid"
                style={{
                  gridTemplateColumns: `repeat(${d.selectedTable.columns}, minmax(120px, 1fr))`,
                }}
              >
                {tableDraft.map((value, index) => {
                  const row = Math.floor(index / d.selectedTable!.columns) + 1;
                  const column = (index % d.selectedTable!.columns) + 1;
                  return (
                    <label key={index}>
                      <span>
                        Ligne {row} · Colonne {column}
                      </span>
                      <input
                        value={value}
                        maxLength={80}
                        onChange={(event) =>
                          setTableDraft((current) =>
                            current.map((cell, i) =>
                              i === index ? event.target.value : cell,
                            ),
                          )
                        }
                        aria-label={`Ligne ${row}, colonne ${column}`}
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
                Annuler
              </button>
              <button className="primary-button">Appliquer au tableau</button>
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
            <h2 id="help-title">Le geste et le raccourci</h2>
            <IconButton
              icon="close"
              label="Fermer l’aide"
              onClick={() => setHelp(false)}
            />
          </div>
          <p>Tout ce qu’il faut pour rester dans vos idées.</p>
          <div className="shortcut-list">
            {[
              ["Crayon / Gomme / Surligneur", "B / E / M"],
              ["Sélection / Déplacer la vue", "V / H"],
              ["Rectangle / Ellipse / Texte", "R / O / T"],
              ["Annuler / Rétablir", "Ctrl Z / Ctrl Maj Z"],
              ["Taille de la gomme", "[ / ]"],
              ["Nouvelle feuille", "Ctrl Entrée"],
              ["Feuille précédente / suivante", "Alt ↑ / Alt ↓"],
              ["Supprimer la feuille", "Ctrl Maj Retour arrière"],
              ["Déplacer la vue / Recentrer", "Espace / 0"],
              ["Masquer les outils depuis le dessin", "Tab"],
              ["Dupliquer / Enregistrer le projet", "Ctrl D / Ctrl S"],
            ].map(([label, key]) => (
              <div key={label}>
                <span>{label}</span>
                <kbd>{key}</kbd>
              </div>
            ))}
          </div>
          <p className="help-note">
            Sur Mac, utilisez ⌘ à la place de Ctrl. Le trait assisté ajuste les
            lignes et les rectangles au crayon, localement. Les PDF exportés
            réunissent le document et vos annotations en images ; gardez le
            projet Drawit pour les modifier.
          </p>
          <button
            className="primary-button full-width"
            onClick={() => setHelp(false)}
          >
            Revenir à mes idées
          </button>
        </dialog>
      )}
    </div>
  );
}
