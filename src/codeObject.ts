import { FabricText, Group, Rect, type TextStyle } from "fabric";
import {
  BACKGROUND,
  colorize,
  INKS,
  LANGUAGES,
  type CodeLanguage,
} from "./codeHighlight";

// Everything needed to draw a listing again, stored on the inserted object.
export type CodeBlock = { language: CodeLanguage; source: string };

const FONT =
  "ui-monospace, Menlo, Consolas, 'DejaVu Sans Mono', 'Liberation Mono', monospace";
const SIZE = 22;
const PADDING = 18;

export const withoutTabs = (source: string) => source.replace(/\t/g, "    ");

export function codeGroup({ language, source }: CodeBlock): Group {
  const text = new FabricText(withoutTabs(source), {
    left: PADDING,
    top: PADDING,
    fontFamily: FONT,
    fontSize: SIZE,
    lineHeight: 1.35,
    fill: INKS.plain,
  });
  const inks = colorize(text.text, language).flatMap((piece) =>
    Array<string | undefined>(piece.text.length).fill(
      piece.kind && INKS[piece.kind],
    ),
  );
  const styles: TextStyle = {};
  let at = 0;
  text._textLines.forEach((letters, row) => {
    letters.forEach((letter, column) => {
      const fill = inks[at];
      if (fill) (styles[row] ??= {})[column] = { fill };
      at += letter.length;
    });
    at++;
  });
  text.set({ styles });
  // Another device may have a wider font: the frame leaves room for it.
  const columns = Math.max(...text._textLines.map(({ length }) => length));
  const frame = new Rect({
    left: 0,
    top: 0,
    width: Math.max(text.width, columns * SIZE * 0.61) + 2 * PADDING,
    height: text.height + 2 * PADDING,
    rx: 10,
    ry: 10,
    fill: BACKGROUND,
    stroke: "#dcdce2",
    strokeWidth: 1,
  });
  const group = new Group([frame, text], { subTargetCheck: false });
  group.set({
    code: { language, source },
    label: LANGUAGES.find(({ id }) => id === language)?.label,
  });
  return group;
}
