import { useEffect, useRef, useState } from 'react';
import { Icon, type IconName } from './icons';
import { useDrawing, type Tool } from './useDrawing';

const COLORS = ['#252525', '#ffffff', '#526fde', '#9263c7', '#df5f67', '#ed9952', '#e5c543', '#54a17a', '#53a4b5', '#969696'];
const TOOLS: { id: Tool; icon: IconName; label: string; key: string }[] = [
  { id: 'select', icon: 'cursor', label: 'Sélection', key: 'V' },
  { id: 'hand', icon: 'hand', label: 'Déplacer la vue', key: 'H' },
  { id: 'pencil', icon: 'pencil', label: 'Crayon', key: 'B' },
  { id: 'eraser', icon: 'eraser', label: 'Supprimer un objet', key: 'E' },
  { id: 'rectangle', icon: 'rectangle', label: 'Rectangle', key: 'R' },
  { id: 'ellipse', icon: 'circle', label: 'Ellipse', key: 'O' },
  { id: 'text', icon: 'text', label: 'Texte', key: 'T' },
];
type Menu = 'style' | 'sheets' | 'file' | null;

function IconButton({ icon, label, onClick, disabled, active, className = '' }: { icon: IconName; label: string; onClick: () => void; disabled?: boolean; active?: boolean; className?: string }) {
  return <button type="button" className={`icon-button ${active ? 'active' : ''} ${className}`} title={label} aria-label={label} aria-pressed={active === undefined ? undefined : active} onClick={onClick} disabled={disabled}><Icon name={icon} size={18} /></button>;
}

export default function App() {
  const d = useDrawing();
  const [menu, setMenu] = useState<Menu>(null);
  const [grid, setGrid] = useState(false);
  const [help, setHelp] = useState(false);
  const [uiHidden, setUiHidden] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const helpDialog = useRef<HTMLDialogElement>(null);
  const imageInput = useRef<HTMLInputElement>(null);
  const projectInput = useRef<HTMLInputElement>(null);
  const currentIndex = d.pages.findIndex(p => p.id === d.activePage);
  const currentPage = d.pages[currentIndex];
  const isShape = d.tool === 'rectangle' || d.tool === 'ellipse' || ['rect', 'ellipse', 'circle'].includes(d.selected?.type.toLowerCase() || '');
  const toggleMenu = (next: Exclude<Menu, null>) => setMenu(current => current === next ? null : next);

  useEffect(() => { if (help) helpDialog.current?.showModal(); }, [help]);
  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (target.closest('input, textarea, select, dialog, [contenteditable="true"]')) return;
      if (event.key === '?') { event.preventDefault(); setMenu(null); setHelp(true); }
      if (event.key === 'Escape') setMenu(null);
      if (event.key === 'Tab' && !event.shiftKey && (uiHidden || target === document.body || target.tagName === 'CANVAS')) {
        event.preventDefault(); setMenu(null); setUiHidden(hidden => !hidden);
      }
    };
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, [uiHidden]);
  useEffect(() => {
    const update = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);
  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { d.notify('Le navigateur refuse le plein écran. Essayez la touche F11.'); }
  }

  return <div className={`app ${uiHidden ? 'hide-controls' : ''}`}>
    <input ref={imageInput} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" hidden onChange={e => { const file = e.currentTarget.files?.[0]; if (file) void d.importImage(file); e.currentTarget.value = ''; }} />
    <input ref={projectInput} type="file" accept=".json,.drawit.json" hidden onChange={e => { const file = e.currentTarget.files?.[0]; if (file) void d.importProject(file); e.currentTarget.value = ''; }} />

    <main className="paper-workspace" aria-label="Feuille de dessin" aria-busy={d.loading}>
      <div className={`sheet-surface ${grid ? 'paper-grid' : ''} ${d.pageMotion ? `motion-${d.pageMotion}` : ''} ${d.loading ? 'sheet-busy' : ''}`} ref={d.stageEl} style={grid ? { backgroundSize: `${24 * d.view.zoom}px ${24 * d.view.zoom}px`, backgroundPosition: `${d.view.x}px ${d.view.y}px` } : undefined}>
        <canvas ref={d.canvasEl} aria-label="Feuille blanche interactive" />
      </div>
    </main>

    {!uiHidden && <>
      <div className="app-signature"><span>drawit</span><span className={`save-indicator ${d.saveState.startsWith('Sauvegardé') ? '' : 'saving'}`} title={d.saveState} aria-label={d.saveState}><Icon name="check" size={13} /></span></div>
      {menu && <button className="menu-backdrop" aria-label="Fermer le menu" onClick={() => setMenu(null)} />}

      <div className="drawing-toolbar floating-control" role="toolbar" aria-label="Outils de dessin">
        <div className="history-tools"><IconButton icon="undo" label="Annuler (Ctrl+Z)" onClick={d.undo} disabled={!d.historyState.undo || d.loading} /><IconButton icon="redo" label="Rétablir (Ctrl+Maj+Z)" onClick={d.redo} disabled={!d.historyState.redo || d.loading} /></div>
        <span className="divider" />
        <div className="drawing-tools">{TOOLS.map(t => <button key={t.id} type="button" className={`tool-button ${d.tool === t.id ? 'selected' : ''}`} onClick={() => d.setTool(t.id)} aria-label={`${t.label} (${t.key})`} aria-pressed={d.tool === t.id} disabled={d.loading} title={`${t.label} · ${t.key}`}><Icon name={t.icon} size={19} /></button>)}</div>
        <span className="divider" />
        <button className={`style-button ${menu === 'style' ? 'active' : ''}`} onClick={() => toggleMenu('style')} aria-label="Couleur et épaisseur" aria-expanded={menu === 'style'} aria-controls="style-menu" title="Couleur et épaisseur"><span className="current-color" style={{ background: d.color }} /><span className="current-width">{d.strokeWidth}</span></button>
        {menu === 'style' && <section className="popover style-popover" id="style-menu" role="dialog" aria-label="Réglages du dessin">
          <div className="popover-heading"><h2>Trait</h2><span>{d.strokeWidth} px</span></div>
          <input type="range" min="1" max="40" value={d.strokeWidth} onChange={e => d.changeWidth(Number(e.target.value))} aria-label="Épaisseur du trait" />
          <div className="width-presets">{[1, 3, 8, 16].map(width => <button key={width} className={d.strokeWidth === width ? 'active' : ''} onClick={() => d.changeWidth(width)} aria-label={`Trait de ${width} pixels`}><span style={{ width: Math.min(width, 12), height: Math.min(width, 12) }} /></button>)}</div>
          <h2 className="color-heading">Couleur</h2>
          <div className="color-palette">{COLORS.map(color => <button key={color} className={`swatch ${d.color.toLowerCase() === color ? 'selected' : ''}`} style={{ background: color }} aria-label={`Couleur ${color}`} aria-pressed={d.color.toLowerCase() === color} onClick={() => d.changeColor(color)}>{d.color.toLowerCase() === color && <Icon name="check" size={14} style={{ color: color === '#ffffff' || color === '#e5c543' ? '#252525' : '#ffffff' }} />}</button>)}</div>
          <label className="custom-color"><span>Personnalisée</span><span>{d.color.toUpperCase()}</span><input type="color" value={d.color} onChange={e => d.changeColor(e.target.value)} aria-label="Couleur personnalisée" /></label>
          {isShape && <div className="shape-style"><button className={!d.filled ? 'active' : ''} aria-pressed={!d.filled} onClick={() => d.setFilled(false)}>Contour</button><button className={d.filled ? 'active' : ''} aria-pressed={d.filled} onClick={() => d.setFilled(true)}>Plein</button></div>}
          {d.selected && <div className="selection-settings"><label>Opacité <span>{d.opacity} %</span><input type="range" min="5" max="100" step="5" value={d.opacity} onChange={e => d.changeOpacity(Number(e.target.value))} aria-label="Opacité de la sélection" /></label><div className="selection-actions"><IconButton icon="copy" label="Dupliquer la sélection (Ctrl+D)" onClick={() => void d.duplicate()} /><IconButton icon="arrowUp" label="Avancer la sélection" onClick={() => d.reorder(true)} /><IconButton icon="arrowDown" label="Reculer la sélection" onClick={() => d.reorder(false)} /><IconButton icon="trash" label="Supprimer la sélection" onClick={d.remove} /></div></div>}
        </section>}
      </div>

      <div className="file-controls"><div className="mobile-history-tools"><IconButton icon="undo" label="Annuler (Ctrl+Z)" onClick={d.undo} disabled={!d.historyState.undo || d.loading} /><IconButton icon="redo" label="Rétablir (Ctrl+Maj+Z)" onClick={d.redo} disabled={!d.historyState.redo || d.loading} /></div><IconButton icon={fullscreen ? 'collapse' : 'expand'} label={fullscreen ? 'Quitter le plein écran' : 'Plein écran'} onClick={() => void toggleFullscreen()} /><div className="file-menu-anchor"><IconButton icon="more" label="Fichier et options" onClick={() => toggleMenu('file')} active={menu === 'file'} />{menu === 'file' && <section className="popover file-popover" role="dialog" aria-label="Fichier et options"><label className="project-title">Nom du carnet<input value={d.name} maxLength={60} onChange={e => d.rename(e.target.value)} aria-label="Nom du projet" /></label><button className="menu-item" onClick={() => { projectInput.current?.click(); setMenu(null); }}><Icon name="folder" size={17} />Ouvrir un projet</button><button className="menu-item" onClick={() => { imageInput.current?.click(); setMenu(null); }}><Icon name="image" size={17} />Importer une image</button><div className="menu-separator" /><button className="menu-item" onClick={() => { void d.exportPng(); setMenu(null); }}><Icon name="download" size={17} />Exporter en PNG</button><button className="menu-item" onClick={() => { d.exportProject(); setMenu(null); }}><Icon name="page" size={17} />Télécharger le projet<kbd>Ctrl S</kbd></button><div className="menu-separator" /><button className="menu-item" onClick={() => setGrid(value => !value)} aria-pressed={grid}><Icon name="grid" size={17} />Quadrillage{grid && <Icon name="check" size={15} />}</button><button className="menu-item" onClick={() => { setMenu(null); setHelp(true); }}><Icon name="help" size={17} />Raccourcis clavier<kbd>?</kbd></button><p className="storage-note">{d.saveState}</p></section>}</div></div>

      <div className="sheet-controls floating-control" aria-label="Navigation entre les feuilles">
        <IconButton icon="left" label="Feuille précédente (Alt+↑)" onClick={() => d.adjacentPage(-1)} disabled={currentIndex === 0 || d.loading} />
        <button className="sheet-picker" onClick={() => toggleMenu('sheets')} aria-expanded={menu === 'sheets'} aria-controls="sheets-menu"><span>{currentPage?.name}</span><span className="sheet-counter">{currentIndex + 1}/{d.pages.length}</span><Icon name="chevron" size={12} /></button>
        <IconButton icon="right" label="Feuille suivante (Alt+↓)" onClick={() => d.adjacentPage(1)} disabled={currentIndex === d.pages.length - 1 || d.loading} />
        <span className="divider" />
        <IconButton icon="plus" label="Nouvelle feuille (Ctrl+Entrée)" onClick={d.addPage} disabled={d.loading} />
        <IconButton icon="trash" label="Supprimer la feuille (Ctrl+Maj+Retour arrière)" onClick={() => void d.deletePage()} disabled={d.loading} className="delete-sheet-button" />
        {menu === 'sheets' && <section className="popover sheets-popover" id="sheets-menu" role="dialog" aria-label="Choisir une feuille"><div className="popover-heading"><h2>Feuilles</h2><span>{d.pages.length}</span></div><div className="sheet-list">{d.pages.map((page, index) => <button key={page.id} className={`sheet-list-item ${page.id === d.activePage ? 'selected' : ''}`} disabled={d.loading} aria-pressed={page.id === d.activePage} onClick={() => { void d.switchPage(page.id); setMenu(null); }}><Icon name="page" size={16} /><span>{page.name}</span><span>{index + 1}</span>{page.id === d.activePage && <Icon name="check" size={14} />}</button>)}</div><div className="menu-separator" /><button className="menu-item" onClick={() => { d.addPage(); setMenu(null); }} disabled={d.loading}><Icon name="plus" size={17} />Nouvelle feuille<kbd>Ctrl ↵</kbd></button>{d.deletedPages.length > 0 && <button className="menu-item restore-menu-item" onClick={() => { void d.restoreDeletedPage(); setMenu(null); }} disabled={d.loading}><Icon name="undo" size={17} /><span>Récupérer une feuille<small>{d.deletedPages.length} supprimée{d.deletedPages.length > 1 ? 's' : ''}</small></span></button>}</section>}
      </div>

      <div className="zoom-controls floating-control"><IconButton icon="minus" label="Dézoomer" onClick={() => d.zoom(1 / 1.2)} /><button className="zoom-value" onClick={d.fit} title="Recentrer (0)">{Math.round(d.view.zoom * 100)} %</button><IconButton icon="plus" label="Zoomer" onClick={() => d.zoom(1.2)} /><span className="divider" /><IconButton icon="fit" label="Recentrer (0)" onClick={d.fit} /></div>
    </>}
    {uiHidden && <button className="reveal-tools" onClick={() => setUiHidden(false)} aria-label="Afficher les outils (Tab)" title="Afficher les outils (Tab)"><Icon name="more" size={20} /></button>}
    {d.toast && <div role="status" className="toast"><span>{d.toast}</span>{d.toast.startsWith('Feuille supprimée') && d.deletedPages.length > 0 && <button onClick={() => void d.restoreDeletedPage()} disabled={d.loading}>Récupérer</button>}</div>}

    {help && <dialog ref={helpDialog} className="help-dialog" aria-labelledby="help-title" onCancel={() => setHelp(false)} onClick={e => { if (e.target === e.currentTarget) setHelp(false); }}><section className="help-content"><div className="popover-heading"><h2 id="help-title">Raccourcis clavier</h2><IconButton icon="close" label="Fermer l’aide" onClick={() => setHelp(false)} /></div><div className="shortcut-list">{[['Nouvelle feuille', 'Ctrl + Entrée'], ['Feuille précédente / suivante', 'Alt + ↑ / ↓'], ['Supprimer la feuille', 'Ctrl + Maj + Retour arrière'], ['Annuler / récupérer la feuille', 'Ctrl + Z'], ['Rétablir un tracé', 'Ctrl + Maj + Z'], ['Déplacer la vue', 'Espace + glisser'], ['Zoomer autour du pointeur', 'Molette'], ['Recentrer', '0'], ['Masquer les outils depuis le dessin', 'Tab'], ['Crayon / Sélection / Gomme', 'B / V / E'], ['Rectangle / Ellipse / Texte', 'R / O / T'], ['Dupliquer la sélection', 'Ctrl + D'], ['Télécharger le projet', 'Ctrl + S']].map(([label, key]) => <div key={label}><span>{label}</span><kbd>{key}</kbd></div>)}</div><p>Sur Mac, utilisez ⌘ à la place de Ctrl. Les feuilles supprimées restent récupérables depuis le menu des feuilles.</p><button className="done-button" onClick={() => setHelp(false)}>Revenir au dessin</button></section></dialog>}
  </div>;
}
