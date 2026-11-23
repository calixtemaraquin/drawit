import { useCallback, useEffect, useRef, useState } from 'react';
import { BaseFabricObject, Canvas, Ellipse, FabricImage, FabricObject, InteractiveFabricObject, IText, PencilBrush, Point, Rect, StaticCanvas } from 'fabric';
import { blankPage, normalizeProject, readProject, STORAGE_KEY, type DeletedPage, type Project } from './project';

declare module 'fabric' {
  interface FabricObject { id?: string; label?: string }
  interface SerializedObjectProps { id?: string; label?: string }
}
BaseFabricObject.customProperties = ['id', 'label'];
Object.assign(BaseFabricObject.ownDefaults, { originX: 'left', originY: 'top' });
Object.assign(InteractiveFabricObject.ownDefaults, { cornerColor: '#ffffff', cornerStrokeColor: '#526fde', borderColor: '#526fde', cornerSize: 9, transparentCorners: false, borderScaleFactor: 1.5, padding: 4 });

export type Tool = 'select' | 'hand' | 'pencil' | 'rectangle' | 'ellipse' | 'text' | 'eraser';
type History = { entries: string[]; index: number };
const TOOL_NAMES: Record<Tool, string> = { select: 'Sélection', hand: 'Déplacer la vue', pencil: 'Crayon', rectangle: 'Rectangle', ellipse: 'Ellipse', text: 'Texte', eraser: 'Supprimer un objet' };

function objectLabel(obj: FabricObject): string {
  if (obj instanceof IText) return obj.text.replace(/\n/g, ' ').slice(0, 27) || 'Texte';
  return obj.label || ({ rect: 'Rectangle', ellipse: 'Ellipse', circle: 'Cercle', path: 'Dessin', image: 'Image' }[obj.type.toLowerCase()] || 'Élément');
}
function motionDelay(milliseconds: number) {
  return new Promise(resolve => setTimeout(resolve, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : milliseconds));
}
function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function useDrawing() {
  const [initial] = useState(readProject);
  const canvasEl = useRef<HTMLCanvasElement>(null);
  const stageEl = useRef<HTMLDivElement>(null);
  const canvas = useRef<Canvas | null>(null);
  const [name, setName] = useState(initial.name);
  const nameRef = useRef(name);
  const [pages, setPages] = useState(initial.pages);
  const pagesRef = useRef(pages);
  const [activePage, setActivePage] = useState(initial.activePage);
  const activeRef = useRef(activePage);
  const [deletedPages, setDeletedPages] = useState(initial.deletedPages);
  const deletedRef = useRef(deletedPages);
  const nextPageNumber = useRef(initial.nextPageNumber);
  const recentDeletion = useRef(false);
  const pageViews = useRef<Record<string, [number, number, number, number, number, number]>>({});
  const [pageMotion, setPageMotion] = useState<'deleting' | 'arriving' | null>(null);
  const [tool, setTool] = useState<Tool>('pencil');
  const toolRef = useRef<Tool>(tool);
  const [color, setColor] = useState('#252525');
  const colorRef = useRef(color);
  const [strokeWidth, setStrokeWidth] = useState(3);
  const widthRef = useRef(strokeWidth);
  const [filled, setFilled] = useState(false);
  const filledRef = useRef(filled);
  const [opacity, setOpacity] = useState(100);
  const [selected, setSelected] = useState<FabricObject | null>(null);
  const [objects, setObjects] = useState<FabricObject[]>([]);
  const [view, setView] = useState({ zoom: 1, x: 0, y: 0 });
  const [historyState, setHistoryState] = useState({ undo: false, redo: false });
  const [saveState, setSaveState] = useState('Sauvegardé sur cet appareil');
  const [toast, setToast] = useState('');
  const [loading, setLoading] = useState(true);
  const histories = useRef<Record<string, History>>({});
  const restoring = useRef(false);
  const busy = useRef(true);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const space = useRef(false);
  const [, refresh] = useState(0);

  const notify = useCallback((message: string) => setToast(message), []);
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(''), 3500); return () => clearTimeout(timer); }, [toast]);

  const projectData = useCallback((): Project => ({ version: 1, mode: 'paper', name: nameRef.current, activePage: activeRef.current, pages: pagesRef.current, deletedPages: deletedRef.current, nextPageNumber: nextPageNumber.current }), []);
  const persist = useCallback(() => {
    clearTimeout(saveTimer.current);
    setSaveState('Sauvegarde…');
    saveTimer.current = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(projectData()));
        setSaveState('Sauvegardé sur cet appareil');
      } catch { setSaveState('Pensez à télécharger le projet'); }
    }, 350);
  }, [projectData]);
  useEffect(() => {
    const flush = () => {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(projectData())); } catch { /* The downloadable project remains available when storage is full. */ }
    };
    window.addEventListener('pagehide', flush);
    return () => window.removeEventListener('pagehide', flush);
  }, [projectData]);
  const syncView = useCallback(() => {
    const c = canvas.current; if (!c) return;
    setView({ zoom: c.getZoom(), x: c.viewportTransform[4], y: c.viewportTransform[5] });
  }, []);
  const fit = useCallback(() => {
    const c = canvas.current; if (!c) return;
    const page = pagesRef.current.find(p => p.id === activeRef.current);
    if (!c.getObjects().length) c.setViewportTransform([1, 0, 0, 1, 0, 0]);
    else {
      const bounds = c.getObjects().map(o => o.getBoundingRect());
      const left = Math.min(0, ...bounds.map(b => b.left));
      const top = Math.min(0, ...bounds.map(b => b.top));
      const width = Math.max(page?.width || c.width, ...bounds.map(b => b.left + b.width)) - left;
      const height = Math.max(page?.height || c.height, ...bounds.map(b => b.top + b.height)) - top;
      const z = Math.max(.1, Math.min(c.width / width, c.height / height, 1));
      c.setViewportTransform([z, 0, 0, z, -left * z + (c.width - width * z) / 2, -top * z + (c.height - height * z) / 2]);
    }
    syncView();
  }, [syncView]);
  const configure = useCallback(() => {
    const c = canvas.current; if (!c) return;
    const t = space.current ? 'hand' : toolRef.current;
    c.isDrawingMode = t === 'pencil';
    c.selection = t === 'select';
    c.skipTargetFind = t === 'hand' || t === 'pencil' || t === 'rectangle' || t === 'ellipse' || t === 'text';
    c.defaultCursor = t === 'hand' ? 'grab' : t === 'select' ? 'default' : 'crosshair';
    c.hoverCursor = t === 'eraser' ? 'not-allowed' : t === 'select' ? 'move' : c.defaultCursor;
    c.getObjects().forEach(o => { o.selectable = t === 'select'; });
    if (c.freeDrawingBrush) { c.freeDrawingBrush.color = colorRef.current; c.freeDrawingBrush.width = widthRef.current; }
    c.requestRenderAll();
  }, []);
  const syncSelection = useCallback(() => {
    const c = canvas.current; if (!c) return;
    const obj = c.getActiveObject() || null;
    setSelected(obj); setObjects([...c.getObjects()].reverse()); refresh(n => n + 1);
    if (obj) {
      setOpacity(Math.round(obj.opacity * 100));
      const paint = obj instanceof IText || (obj.fill && obj.fill !== 'transparent') ? obj.fill : obj.stroke;
      if (typeof paint === 'string' && /^#[0-9a-f]{6}$/i.test(paint)) { setColor(paint); colorRef.current = paint; }
    }
  }, []);
  const syncHistory = useCallback(() => {
    const h = histories.current[activeRef.current];
    setHistoryState({ undo: recentDeletion.current || (!!h && h.index > 0), redo: !!h && h.index < h.entries.length - 1 });
  }, []);
  const snapshot = useCallback(() => {
    const c = canvas.current; if (!c) return null;
    const data = c.toObject(); delete data.clipPath; return data;
  }, []);
  const commit = useCallback((addHistory = true) => {
    const c = canvas.current; if (!c || restoring.current) return;
    c.getObjects().forEach(o => { o.id ||= crypto.randomUUID(); });
    const json = snapshot(); if (!json) return;
    const serialized = JSON.stringify(json);
    if (addHistory) {
      const h = histories.current[activeRef.current] ||= { entries: [], index: -1 };
      if (h.entries[h.index] !== serialized) {
        if (h.index >= 0) recentDeletion.current = false;
        h.entries = h.entries.slice(0, h.index + 1); h.entries.push(serialized);
        if (h.entries.length > 60) h.entries.shift();
        h.index = h.entries.length - 1;
      }
    }
    pageViews.current[activeRef.current] = [...c.viewportTransform];
    pagesRef.current = pagesRef.current.map(p => p.id === activeRef.current ? { ...p, json } : p);
    setPages(pagesRef.current); syncSelection(); syncHistory(); persist();
  }, [snapshot, syncSelection, syncHistory, persist]);

  useEffect(() => {
    if (!canvasEl.current || !stageEl.current) return;
    const stage = stageEl.current;
    const c = new Canvas(canvasEl.current, { width: stage.clientWidth, height: stage.clientHeight, preserveObjectStacking: true, selectionColor: '#526fde18', selectionBorderColor: '#526fde', enableRetinaScaling: true, stopContextMenu: true });
    canvas.current = c;
    c.upperCanvasEl.tabIndex = 0;
    c.upperCanvasEl.setAttribute('aria-label', 'Surface de dessin. Tab pour masquer ou afficher les outils.');
    c.freeDrawingBrush = new PencilBrush(c);
    let disposed = false;
    const initialize = async () => {
      try {
        const page = initial.pages.find(p => p.id === initial.activePage) || initial.pages[0];
        if (page.json) await c.loadFromJSON(page.json);
        if (disposed) return;
        c.clipPath = undefined; fit(); configure(); commit(); busy.current = false; setLoading(false);
      } catch { if (!disposed) { notify('Ce projet ne peut pas être ouvert. Vous pouvez importer un autre fichier.'); busy.current = false; setLoading(false); } }
    };
    void initialize();
    const resize = new ResizeObserver(() => {
      c.setDimensions({ width: stage.clientWidth, height: stage.clientHeight });
      syncView();
    });
    resize.observe(stage);
    c.on('selection:created', syncSelection); c.on('selection:updated', syncSelection); c.on('selection:cleared', syncSelection);
    c.on('object:modified', () => commit());
    c.on('text:editing:exited', () => commit());
    c.on('path:created', ({ path }) => { path.label = 'Trait de crayon'; commit(); });
    let pan: { x: number; y: number } | null = null;
    let shape: Rect | Ellipse | null = null;
    let origin = new Point();
    c.on('mouse:down', ({ e, target }) => {
      if (busy.current) return;
      const t = space.current ? 'hand' : toolRef.current;
      const event = 'touches' in e ? e.touches[0] || e.changedTouches[0] : e;
      if (t === 'hand' || ('button' in e && e.button === 1)) {
        e.preventDefault(); pan = { x: event.clientX, y: event.clientY }; c.setCursor('grabbing'); return;
      }
      const p = c.getScenePoint(e);
      if (t === 'eraser' && target) { c.remove(target); c.discardActiveObject(); commit(); }
      if (t === 'text') {
        const text = new IText('Votre idée', { left: p.x, top: p.y, fontSize: 36, fontFamily: 'sans-serif', fill: colorRef.current });
        c.add(text); toolRef.current = 'select'; setTool('select'); configure(); c.setActiveObject(text); text.enterEditing(); text.selectAll(); commit();
      }
      if (t === 'rectangle' || t === 'ellipse') {
        origin = p;
        const props = { left: p.x, top: p.y, fill: filledRef.current ? colorRef.current : 'transparent', stroke: filledRef.current ? undefined : colorRef.current, strokeWidth: filledRef.current ? 0 : widthRef.current, selectable: false, evented: false };
        shape = t === 'rectangle' ? new Rect({ ...props, width: 1, height: 1, rx: 3, ry: 3 }) : new Ellipse({ ...props, rx: 1, ry: 1 });
        c.add(shape);
      }
    });
    c.on('mouse:move', ({ e }) => {
      if (pan) {
        const event = 'touches' in e ? e.touches[0] || e.changedTouches[0] : e; const v = [...c.viewportTransform] as typeof c.viewportTransform;
        v[4] += event.clientX - pan.x; v[5] += event.clientY - pan.y;
        pan = { x: event.clientX, y: event.clientY }; c.setViewportTransform(v); syncView();
      }
      if (shape) {
        const p = c.getScenePoint(e); const w = Math.abs(p.x - origin.x), h = Math.abs(p.y - origin.y);
        shape.set({ left: Math.min(p.x, origin.x), top: Math.min(p.y, origin.y) });
        if (shape instanceof Ellipse) shape.set({ rx: w / 2, ry: h / 2 }); else shape.set({ width: w, height: h });
        c.requestRenderAll();
      }
    });
    c.on('mouse:up', () => {
      if (pan) { pan = null; configure(); }
      if (shape) {
        if (shape.width < 3 || shape.height < 3) c.remove(shape);
        else { shape.evented = true; shape.setCoords(); c.setActiveObject(shape); }
        shape = null; toolRef.current = 'select'; setTool('select'); configure(); commit();
      }
    });
    c.on('mouse:wheel', ({ e }) => {
      e.preventDefault(); e.stopPropagation();
      c.zoomToPoint(c.getViewportPoint(e), Math.min(4, Math.max(.1, c.getZoom() * .998 ** e.deltaY))); syncView();
    });
    return () => { disposed = true; resize.disconnect(); clearTimeout(saveTimer.current); void c.dispose(); canvas.current = null; };
  }, [initial, fit, configure, commit, syncSelection, syncView, notify]);

  useEffect(() => { toolRef.current = tool; if (tool !== 'select') canvas.current?.discardActiveObject(); configure(); syncSelection(); }, [tool, configure, syncSelection]);
  useEffect(() => { colorRef.current = color; widthRef.current = strokeWidth; filledRef.current = filled; configure(); }, [color, strokeWidth, filled, configure]);

  const rename = useCallback((value: string) => { setName(value); nameRef.current = value; persist(); }, [persist]);
  const zoom = useCallback((factor: number) => { const c = canvas.current; if (!c) return; c.zoomToPoint(new Point(c.width / 2, c.height / 2), Math.max(.1, Math.min(4, c.getZoom() * factor))); syncView(); }, [syncView]);
  const changeColor = useCallback((value: string) => {
    setColor(value); colorRef.current = value;
    const c = canvas.current;
    c?.getActiveObjects().forEach(o => { if (o instanceof IText || (o.fill && o.fill !== 'transparent')) o.set('fill', value); else o.set('stroke', value); });
    c?.requestRenderAll(); if (c?.getActiveObject()) commit();
  }, [commit]);
  const changeOpacity = useCallback((value: number) => { setOpacity(value); const c = canvas.current; c?.getActiveObjects().forEach(o => o.set('opacity', value / 100)); c?.requestRenderAll(); if (c?.getActiveObject()) commit(); }, [commit]);
  const changeWidth = useCallback((value: number) => {
    setStrokeWidth(value); widthRef.current = value;
    const c = canvas.current; c?.getActiveObjects().forEach(o => { if (o.stroke) o.set('strokeWidth', value); });
    c?.requestRenderAll(); if (c?.getActiveObject()) commit();
  }, [commit]);
  const remove = useCallback(() => { const c = canvas.current; if (!c || busy.current) return; c.remove(...c.getActiveObjects()); c.discardActiveObject(); commit(); }, [commit]);
  const duplicate = useCallback(async () => {
    const c = canvas.current, o = c?.getActiveObject(); if (!c || !o || busy.current) return;
    const copy = await o.clone(); copy.set({ left: o.left + 24, top: o.top + 24, id: crypto.randomUUID() });
    if (copy.type === 'activeselection') { notify('Dupliquez les éléments un par un dans cette version.'); return; }
    c.add(copy); c.setActiveObject(copy); commit();
  }, [commit, notify]);
  const restore = useCallback(async (direction: -1 | 1) => {
    const c = canvas.current, h = histories.current[activeRef.current]; if (!c || !h || busy.current) return;
    const next = h.index + direction; if (next < 0 || next >= h.entries.length) return;
    busy.current = true; restoring.current = true;
    try { await c.loadFromJSON(JSON.parse(h.entries[next])); c.clipPath = undefined; h.index = next; configure(); }
    finally { restoring.current = false; busy.current = false; }
    commit(false);
  }, [configure, commit]);
  const switchPage = useCallback(async (id: string) => {
    const c = canvas.current, page = pagesRef.current.find(p => p.id === id); if (!c || !page || busy.current || id === activeRef.current) return;
    commit(false); busy.current = true; restoring.current = true; setLoading(true);
    try {
      await c.loadFromJSON(page.json || { objects: [] }); c.clipPath = undefined; activeRef.current = id; setActivePage(id); recentDeletion.current = false; configure();
      const previousView = pageViews.current[id];
      if (previousView) { c.setViewportTransform(previousView); syncView(); } else fit();
    } catch { notify('Cette feuille ne peut pas être ouverte.');
    } finally { busy.current = false; restoring.current = false; setLoading(false); }
    commit(!histories.current[id]);
  }, [commit, configure, fit, syncView, notify]);
  const addPage = useCallback(() => {
    if (busy.current) return;
    const page = blankPage(nextPageNumber.current++, canvas.current?.width, canvas.current?.height);
    pagesRef.current = [...pagesRef.current, page]; setPages(pagesRef.current); void switchPage(page.id);
  }, [switchPage]);
  const adjacentPage = useCallback((direction: -1 | 1) => {
    const index = pagesRef.current.findIndex(p => p.id === activeRef.current);
    const page = pagesRef.current[index + direction];
    if (page) void switchPage(page.id);
  }, [switchPage]);
  const deletePage = useCallback(async () => {
    const c = canvas.current; if (!c || busy.current) return;
    commit(false);
    const index = pagesRef.current.findIndex(p => p.id === activeRef.current);
    const deleted: DeletedPage = { page: pagesRef.current[index], index };
    busy.current = true; restoring.current = true; setLoading(true); setPageMotion('deleting');
    c.isDrawingMode = false;
    try {
      await motionDelay(300);
      if (canvas.current !== c) return;
      const remaining = pagesRef.current.filter(p => p.id !== deleted.page.id);
      if (!remaining.length) {
        const replacement = blankPage(nextPageNumber.current++, c.width, c.height);
        remaining.push(replacement); deleted.replacementId = replacement.id;
      }
      const next = remaining[Math.min(index, remaining.length - 1)];
      await c.loadFromJSON(next.json || { objects: [] }); c.clipPath = undefined;
      pagesRef.current = remaining; setPages(remaining);
      deletedRef.current = [...deletedRef.current, deleted]; setDeletedPages(deletedRef.current);
      activeRef.current = next.id; setActivePage(next.id);
      const previousView = pageViews.current[next.id];
      if (previousView) { c.setViewportTransform(previousView); syncView(); } else fit();
      setPageMotion('arriving'); await motionDelay(180);
      if (canvas.current !== c) return;
      restoring.current = false; configure(); commit(!histories.current[next.id]);
      recentDeletion.current = true; syncHistory();
      notify('Feuille supprimée. Ctrl + Z pour la récupérer.');
    } catch { notify('La feuille n’a pas pu être supprimée.'); }
    finally { if (canvas.current === c) { restoring.current = false; busy.current = false; setLoading(false); setPageMotion(null); configure(); } }
  }, [commit, configure, fit, syncView, syncHistory, notify]);
  const restoreDeletedPage = useCallback(async () => {
    const c = canvas.current, deleted = deletedRef.current.at(-1); if (!c || !deleted || busy.current) return;
    commit(false); busy.current = true; restoring.current = true; setLoading(true);
    try {
      await c.loadFromJSON(deleted.page.json || { objects: [] }); c.clipPath = undefined;
      const restoredPages = pagesRef.current.filter(p => p.id !== deleted.replacementId || (p.json?.objects?.length || 0) > 0);
      restoredPages.splice(Math.min(deleted.index, restoredPages.length), 0, deleted.page);
      pagesRef.current = restoredPages; setPages(restoredPages);
      deletedRef.current = deletedRef.current.slice(0, -1); setDeletedPages(deletedRef.current);
      activeRef.current = deleted.page.id; setActivePage(deleted.page.id); recentDeletion.current = false;
      const previousView = pageViews.current[deleted.page.id];
      if (previousView) { c.setViewportTransform(previousView); syncView(); } else fit();
      configure();
      restoring.current = false; commit(!histories.current[deleted.page.id]); notify('Feuille restaurée.');
    } catch { notify('Cette feuille ne peut pas être restaurée.'); }
    finally { restoring.current = false; busy.current = false; setLoading(false); }
  }, [commit, configure, fit, syncView, notify]);
  const undo = useCallback(() => {
    if (recentDeletion.current) void restoreDeletedPage(); else void restore(-1);
  }, [restoreDeletedPage, restore]);
  const selectObject = useCallback((obj: FabricObject) => { const c = canvas.current; if (!c) return; toolRef.current = 'select'; setTool('select'); configure(); c.setActiveObject(obj); c.requestRenderAll(); syncSelection(); }, [configure, syncSelection]);
  const toggleVisibility = useCallback((obj: FabricObject) => { obj.set('visible', !obj.visible); canvas.current?.requestRenderAll(); commit(); }, [commit]);
  const reorder = useCallback((front: boolean) => { const c = canvas.current, o = c?.getActiveObject(); if (!c || !o) return; if (front) c.bringObjectForward(o); else c.sendObjectBackwards(o); commit(); }, [commit]);
  const exportPng = useCallback(async () => {
    const json = snapshot(); if (!json) return;
    const c = canvas.current!;
    const page = pagesRef.current.find(p => p.id === activeRef.current)!;
    const bounds = c.getObjects().filter(o => o.visible).map(o => o.getBoundingRect());
    const left = Math.floor(Math.min(0, ...bounds.map(b => b.left - 8)));
    const top = Math.floor(Math.min(0, ...bounds.map(b => b.top - 8)));
    const width = Math.ceil(Math.max(page.width, ...bounds.map(b => b.left + b.width + 8)) - left);
    const height = Math.ceil(Math.max(page.height, ...bounds.map(b => b.top + b.height + 8)) - top);
    const scale = Math.min(2, 8192 / width, 8192 / height, Math.sqrt(16_777_216 / (width * height)));
    const output = new StaticCanvas(undefined, { width: Math.ceil(width * scale), height: Math.ceil(height * scale) });
    try {
      await output.loadFromJSON(json); output.backgroundColor = '#ffffff'; output.setViewportTransform([scale, 0, 0, scale, -left * scale, -top * scale]); output.renderAll();
      const data = output.toDataURL({ format: 'png', multiplier: 1 });
      const blob = await (await fetch(data)).blob(); download(blob, `${nameRef.current || 'Mon dessin'}.png`); notify('Votre image a été exportée.');
    } catch { notify('L’export a échoué. Réessayez après avoir retiré la dernière image importée.'); }
    finally { void output.dispose(); }
  }, [snapshot, notify]);
  const exportProject = useCallback(() => {
    commit(false); download(new Blob([JSON.stringify(projectData(), null, 2)], { type: 'application/json' }), `${nameRef.current || 'Mon dessin'}.drawit.json`);
    notify('Projet téléchargé. Vous pourrez le rouvrir ici.');
  }, [commit, notify, projectData]);
  const importProject = useCallback(async (file: File) => {
    const c = canvas.current; if (!c || busy.current) return;
    try {
      if (file.size > 25 * 1024 * 1024) throw new Error('size');
      const project = normalizeProject(JSON.parse(await file.text()));
      busy.current = true; restoring.current = true; setLoading(true);
      const page = project.pages.find(p => p.id === project.activePage) || project.pages[0];
      await c.loadFromJSON(page.json || { objects: [] }); c.clipPath = undefined;
      histories.current = {}; pagesRef.current = project.pages; setPages(project.pages);
      deletedRef.current = project.deletedPages; setDeletedPages(project.deletedPages); nextPageNumber.current = project.nextPageNumber;
      pageViews.current = {}; recentDeletion.current = false;
      activeRef.current = page.id; setActivePage(page.id); rename(project.name); configure(); fit();
      notify('Projet ouvert.');
    } catch { notify('Fichier invalide. Choisissez un projet .drawit.json de moins de 25 Mo.'); }
    finally { busy.current = false; restoring.current = false; setLoading(false); commit(); }
  }, [rename, configure, fit, commit, notify]);
  const importImage = useCallback(async (file: File) => {
    if (!file.type.startsWith('image/') || file.size > 15 * 1024 * 1024) { notify('Choisissez une image de moins de 15 Mo.'); return; }
    const c = canvas.current; if (!c || busy.current) return;
    try {
      const source = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result as string); reader.onerror = reject; reader.readAsDataURL(file); });
      const image = await FabricImage.fromURL(source); image.scale(Math.min(1, 600 / image.width, 450 / image.height));
      const center = c.getVpCenter();
      image.set({ left: center.x - image.getScaledWidth() / 2, top: center.y - image.getScaledHeight() / 2, label: file.name });
      c.add(image); toolRef.current = 'select'; setTool('select'); configure(); c.setActiveObject(image); commit();
    } catch { notify('Cette image ne peut pas être ouverte. Essayez un fichier PNG ou JPEG.'); }
  }, [commit, configure, notify]);

  useEffect(() => {
    const handleDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest('input, textarea, select, dialog, [contenteditable="true"]') || (canvas.current?.getActiveObject() as IText | undefined)?.isEditing) return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key === 'Enter') { e.preventDefault(); if (!e.repeat) addPage(); return; }
      if (mod && e.shiftKey && e.key === 'Backspace') { e.preventDefault(); if (!e.repeat) void deletePage(); return; }
      if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); if (!e.repeat) adjacentPage(e.key === 'ArrowUp' ? -1 : 1); return; }
      if (e.code === 'Space') { e.preventDefault(); space.current = true; configure(); return; }
      if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) void restore(1); else undo(); return; }
      if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); void restore(1); return; }
      if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); void duplicate(); return; }
      if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); exportProject(); return; }
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remove(); return; }
      if (e.key === 'Escape') { canvas.current?.discardActiveObject(); canvas.current?.requestRenderAll(); setTool('select'); syncSelection(); return; }
      if (mod || e.altKey) return;
      const shortcuts: Record<string, Tool> = { v: 'select', h: 'hand', b: 'pencil', r: 'rectangle', o: 'ellipse', t: 'text', e: 'eraser' };
      if (shortcuts[e.key.toLowerCase()]) setTool(shortcuts[e.key.toLowerCase()]);
      if (e.key === '0') fit();
    };
    const release = () => { space.current = false; configure(); };
    const handleUp = (e: KeyboardEvent) => { if (e.code === 'Space') release(); };
    window.addEventListener('keydown', handleDown); window.addEventListener('keyup', handleUp); window.addEventListener('blur', release);
    return () => { window.removeEventListener('keydown', handleDown); window.removeEventListener('keyup', handleUp); window.removeEventListener('blur', release); };
  }, [configure, duplicate, exportProject, fit, remove, restore, syncSelection, addPage, deletePage, adjacentPage, undo]);

  return { canvasEl, stageEl, name, rename, pages, activePage, deletedPages, pageMotion, tool, setTool, toolName: TOOL_NAMES[tool], color, changeColor, strokeWidth, changeWidth, filled, setFilled, opacity, changeOpacity, selected, objects, objectLabel, view, fit, zoom, historyState, undo, redo: () => void restore(1), saveState, toast, loading, addPage, switchPage, adjacentPage, deletePage, restoreDeletedPage, remove, duplicate, selectObject, toggleVisibility, reorder, exportPng, exportProject, importProject, importImage, notify };
}
