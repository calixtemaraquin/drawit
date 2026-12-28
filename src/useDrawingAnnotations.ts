import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Point, type FabricObject } from "fabric";
import type { Coordinate, LineHeads, LineStyle } from "./annotationGeometry";
import {
  createCheck,
  createNote,
  sheetMasks,
  sheetNotes,
  showTapPart,
  signatureObject,
  STAMPS,
} from "./annotations";
import type { OutlineRow } from "./outline";
import { loadSignature, writeSignature } from "./storage";
import type { DrawingSession } from "./useDrawingSession";
import type { DrawingTools } from "./useDrawingTools";
import type { DrawingHistory } from "./useDrawingHistory";
import { t } from "./i18n";

type StampPreset = (typeof STAMPS)[number] | "custom";

type NoteDraft = {
  book: string;
  sheet: string;
  point: Coordinate;
  id?: string;
  text: string;
};

export function useDrawingAnnotations({
  canvas,
  activePage,
  projectId,
  projectIdRef,
  activeRef,
  busy,
  activeTool,
  colorRef,
  widthRef,
  setTool,
  toolRef,
  commit,
  configure,
  notify,
}: DrawingSession & DrawingTools & DrawingHistory) {
  const [lineHeads, setLineHeads] = useState<{
    line: LineHeads;
    arrow: LineHeads;
  }>({ line: "none", arrow: "arrow" });
  const [lineStyle, setLineStyle] = useState<LineStyle>("solid");
  const [cross, setCross] = useState(false);
  const [stampPreset, setStampPreset] = useState<StampPreset>("APPROVED");
  const [customStamp, setCustomStamp] = useState("");
  const stamp = stampPreset === "custom" ? customStamp : stampPreset;
  const [signature, setSignature] = useState<string[]>([]);
  const [signatureOpen, setSignatureOpen] = useState(false);
  const [note, setNote] = useState<NoteDraft>();
  const settings = useRef({ lineHeads, lineStyle, cross, stamp, signature });
  useLayoutEffect(() => {
    settings.current = { lineHeads, lineStyle, cross, stamp, signature };
  }, [lineHeads, lineStyle, cross, stamp, signature]);

  useEffect(() => {
    let active = true;
    void loadSignature()
      .then((saved) => {
        if (active) setSignature(saved ?? []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const place = useCallback(
    (object: FabricObject, select = false) => {
      const c = canvas.current;
      if (!c || busy.current) return;
      c.add(object);
      if (select) {
        toolRef.current = "select";
        setTool("select");
        configure();
        c.setActiveObject(object);
      } else object.selectable = activeTool() === "select";
      c.requestRenderAll();
      commit();
    },
    [activeTool, busy, canvas, commit, configure, setTool, toolRef],
  );

  const editNote = useCallback(
    (point: Coordinate, object?: FabricObject) => {
      setNote({
        book: projectIdRef.current,
        sheet: activeRef.current,
        point: object?.getCenterPoint() ?? point,
        id: object?.id,
        text: typeof object?.noteText === "string" ? object.noteText : "",
      });
    },
    [activeRef, projectIdRef],
  );

  function saveNote(draft: NoteDraft, value: string) {
    if (
      draft.book !== projectIdRef.current ||
      draft.sheet !== activeRef.current ||
      busy.current
    )
      return;
    const text = value.trim().slice(0, 1000);
    if (!text) return;
    const c = canvas.current;
    const object =
      draft.id &&
      c &&
      sheetNotes(c.getObjects()).find((item) => item.id === draft.id);
    if (object) {
      object.noteText = text;
      commit();
    } else if (!draft.id) place(createNote(draft.point, text));
    setNote(undefined);
  }

  const hideAnswers = useCallback(
    (hide: boolean) => {
      const c = canvas.current;
      if (!c || busy.current) return;
      for (const mask of sheetMasks(c.getObjects())) showTapPart(mask, hide);
      c.requestRenderAll();
      commit();
    },
    [busy, canvas, commit],
  );

  // Ticks the boxes of an exercise of the open sheet, or adds a ticked one.
  const markExercise = useCallback(
    ({ boxes, done, x, y }: OutlineRow) => {
      const c = canvas.current;
      if (!c || busy.current) return;
      const checks = c
        .getObjects()
        .filter(({ id }) => id && boxes.includes(id));
      if (!checks.length) {
        place(createCheck({ x, y }, "#4f9978", false, true));
        return;
      }
      for (const check of checks) showTapPart(check, !done);
      c.requestRenderAll();
      commit();
    },
    [busy, canvas, commit, place],
  );

  const insertSignature = useCallback(
    (point?: Coordinate) => {
      const c = canvas.current;
      const { signature } = settings.current;
      if (!c || busy.current || !signature.length) return;
      const position = point ?? c.getVpCenter().subtract(new Point(65, 15));
      place(signatureObject(position, signature, colorRef.current), true);
    },
    [busy, canvas, colorRef, place],
  );

  async function saveSignature(paths: string[]) {
    try {
      await writeSignature(paths);
      setSignature(paths);
      setSignatureOpen(false);
      notify(t("Signature saved on this device."));
    } catch {
      notify(t("Could not save the signature on this device."));
    }
  }

  return {
    settings,
    lineHeads,
    setLineHeads,
    lineStyle,
    setLineStyle,
    cross,
    setCross,
    stamp,
    stampPreset,
    setStampPreset,
    setStamp: (value: string) => {
      setCustomStamp(value);
      setStampPreset("custom");
    },
    signature,
    signatureOpen,
    setSignatureOpen,
    saveSignature,
    insertSignature,
    note:
      note?.book === projectId && note.sheet === activePage ? note : undefined,
    closeNote: () => setNote(undefined),
    editNote,
    saveNote,
    hideAnswers,
    markExercise,
    place,
    lineOptions: (kind: "line" | "arrow") => ({
      heads: settings.current.lineHeads[kind],
      style: settings.current.lineStyle,
      color: colorRef.current,
      width: widthRef.current,
    }),
  };
}

export type DrawingAnnotations = ReturnType<typeof useDrawingAnnotations>;
