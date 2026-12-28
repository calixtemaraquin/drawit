import { sheetMasks, tapPart } from "./annotations";
import { definitions, TEMPLATES, toolCommands, type Command } from "./commands";
import type { DrawingPage } from "./project";
import type { StudioDrawing } from "./studioControls";
import { t } from "./i18n";

type Action = (() => unknown) | false | undefined;

export function studioCommands(
  d: Pick<
    StudioDrawing,
    | "addPage"
    | "addTemplate"
    | "adjacentPage"
    | "annotations"
    | "changeGroup"
    | "choosePreset"
    | "clearSelection"
    | "copyObjects"
    | "createExample"
    | "deletePage"
    | "deletedPages"
    | "duplicate"
    | "duplicatePage"
    | "exportImage"
    | "exportPdf"
    | "exportProject"
    | "fit"
    | "hasClipboard"
    | "historyState"
    | "loading"
    | "movePageBy"
    | "objects"
    | "pages"
    | "pasteObjects"
    | "preferences"
    | "redo"
    | "remove"
    | "restoreDeletedPage"
    | "selected"
    | "setEraserSize"
    | "setTool"
    | "switchPage"
    | "toggleLock"
    | "undo"
    | "zoom"
  >,
  page: DrawingPage | undefined,
  inBook: boolean,
  showEntries: boolean,
  common: Record<string, Action>,
  studio: Record<string, Action>,
): Command[] {
  const actions: Record<string, Action> = { ...common };
  const names: Record<string, string> = {};
  if (inBook) {
    const index = d.pages.findIndex(({ id }) => id === page?.id);
    const selection = !!d.selected;
    const editable = selection && !d.selected?.locked;
    const eraserSize = (delta: number) => () =>
      d.setEraserSize((size) => Math.max(4, Math.min(120, size + delta)));
    const covers = sheetMasks(d.objects).map((mask) => tapPart(mask)?.visible);
    Object.assign(actions, {
      ...studio,
      pdf: () => d.exportPdf(),
      png: () => d.exportImage("png"),
      svg: () => d.exportImage("svg"),
      "selection-png": selection && (() => d.exportImage("png", true)),
      "selection-svg": selection && (() => d.exportImage("svg", true)),
      book: () => d.exportProject(),
      "new-sheet": d.addPage,
      "previous-sheet": index > 0 && (() => d.adjacentPage(-1)),
      "next-sheet": index < d.pages.length - 1 && (() => d.adjacentPage(1)),
      "move-up": index > 0 && (() => d.movePageBy(-1)),
      "move-down": index < d.pages.length - 1 && (() => d.movePageBy(1)),
      "delete-sheet": () => d.deletePage(),
      "duplicate-sheet": page && (() => d.duplicatePage(page.id)),
      "restore-sheet": !!d.deletedPages.length && d.restoreDeletedPage,
      undo: !!d.historyState.undo && d.undo,
      redo: !!d.historyState.redo && d.redo,
      copy: selection && (() => d.copyObjects()),
      cut: editable && (() => d.copyObjects(true)),
      paste: d.hasClipboard && d.pasteObjects,
      group: editable && (() => d.changeGroup(false)),
      ungroup: editable && (() => d.changeGroup(true)),
      delete: editable && d.remove,
      duplicate: selection && d.duplicate,
      lock: selection && d.toggleLock,
      "hide-answers":
        covers.includes(false) && (() => d.annotations.hideAnswers(true)),
      "show-answers":
        covers.includes(true) && (() => d.annotations.hideAnswers(false)),
      deselect: d.clearSelection,
      "smaller-eraser": eraserSize(-4),
      "larger-eraser": eraserSize(4),
      pan: () => d.setTool("hand"),
      fit: d.fit,
      "zoom-in": () => d.zoom(1.2),
      "zoom-out": () => d.zoom(1 / 1.2),
      sample: d.createExample,
    });
    for (const { id, label } of TEMPLATES)
      actions[`template-${id}`] = () => d.addTemplate(id, label);
    for (const { id } of toolCommands) actions[id] ??= () => d.setTool(id);
    d.preferences.presets.forEach((preset, index) => {
      const id = `preset-${index + 1}`;
      names[id] = t("Use preset: {name}", { name: preset.name });
      actions[id] = () => d.choosePreset(index);
    });
  }

  const commands = definitions.flatMap((command) => {
    const run = actions[command.id];
    return run && (!d.loading || !inBook || command.id in common)
      ? [
          {
            ...command,
            label: names[command.id] ?? command.label,
            run,
            repeat: [
              "undo",
              "redo",
              "smaller-eraser",
              "larger-eraser",
            ].includes(command.id),
          },
        ]
      : [];
  });
  if (!d.loading && inBook && showEntries)
    commands.push(
      ...d.pages.map((sheet, index) => ({
        id: `sheet:${sheet.id}`,
        label: t("Open sheet: {name} ({value})", {
          name: sheet.name,
          value: index + 1,
        }),
        run: () => d.switchPage(sheet.id),
        repeat: false,
      })),
    );
  return commands;
}
