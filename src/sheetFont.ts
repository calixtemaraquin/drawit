import { cache, FabricText, type Abortable } from "fabric";

export const STANDARD = "system-ui";
// The system font follows: Luciole lacks some Greek letters, and an older
// Drawit does not know it.
export const LUCIOLE = "Luciole, system-ui";
export type SheetFont = typeof STANDARD | typeof LUCIOLE;

const FONT_KEY = "drawit.font";
let font: SheetFont = STANDARD;
try {
  if (localStorage.getItem(FONT_KEY) === LUCIOLE) font = LUCIOLE;
} catch {}

// The font of the texts to come.
export const sheetFont = () => font;

export function rememberFont(value: SheetFont) {
  font = value;
  try {
    localStorage.setItem(FONT_KEY, value);
  } catch {}
}

let luciole: Promise<ArrayBuffer | undefined> | undefined;

// The bytes of Luciole once the page can draw with it, or nothing.
export function loadLuciole() {
  luciole ??= (async () => {
    try {
      const response = await fetch(
        new URL("./fonts/Luciole-Regular.ttf", import.meta.url),
      );
      if (!response.ok) throw new Error(response.statusText);
      const bytes = await response.arrayBuffer();
      document.fonts.add(await new FontFace("Luciole", bytes).load());
      cache.clearFontCache(LUCIOLE);
      return bytes;
    } catch {
      luciole = undefined;
    }
  })();
  return luciole;
}
if (font === LUCIOLE) void loadLuciole();

// Fabric measures a text as it creates it, so its font has to be there before:
// for a sheet that opens, a paste, an undo, a thumbnail or an export.
const create = FabricText.fromObject as (
  object: { fontFamily?: string },
  options?: Abortable,
) => Promise<FabricText>;
FabricText.fromObject = async function (
  this: typeof FabricText,
  object: { fontFamily?: string },
  options?: Abortable,
) {
  if (object.fontFamily === LUCIOLE) await loadLuciole();
  return create.call(this, object, options);
} as typeof FabricText.fromObject;
