export type SheetText = { object?: string; text: string };
export type SearchedSheet = {
  book: string;
  sheet: string;
  name: string;
  texts: SheetText[];
};
export type ContentHit = {
  book: string;
  sheet: string;
  name: string;
  object?: string;
  // The words as they are written on the sheet, alone and with their context.
  found: string;
  excerpt: string;
};

type SavedObject = {
  type?: string;
  id?: string;
  label?: string;
  text?: string;
  noteText?: string;
  latex?: string;
  statement?: string;
  objects?: SavedObject[];
};

const SPELLINGS: Record<string, string> = { œ: "oe", æ: "ae", "’": "'" };

// What two spellings of a word have in common: no capitals and no accents.
export function plain(text: string) {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[œæ’]/g, (letter) => SPELLINGS[letter]);
}

function words(object: SavedObject): string {
  return [
    object.text,
    object.noteText,
    object.latex,
    object.statement ??
      (object.type?.toLowerCase() === "image" ? object.label : undefined),
    ...(object.objects ?? []).map(words),
  ]
    .filter(Boolean)
    .join(" ");
}

export const tidy = (text: string) => text.replace(/\s+/g, " ").trim();

export function objectTexts(objects: SavedObject[]): SheetText[] {
  return objects.flatMap((object) => {
    const text = tidy(words(object));
    return text ? [{ object: object.id, text }] : [];
  });
}

// Typing goes through every text again, so its plain form is made once.
const plainTexts = new WeakMap<SheetText, string>();
function plainOf(item: SheetText) {
  let text = plainTexts.get(item);
  if (text === undefined) plainTexts.set(item, (text = plain(item.text)));
  return text;
}

function excerpt(text: string, needle: string) {
  // Losing an accent or splitting a "œ" moves the letters that follow.
  const origin: number[] = [];
  let index = 0;
  for (const letter of text) {
    for (let i = plain(letter).length; i > 0; i--) origin.push(index);
    index += letter.length;
  }
  origin.push(index);
  const at = plain(text).indexOf(needle);
  const start = origin[at];
  const end = origin[at + needle.length];
  const before = text.indexOf(" ", start - 40);
  const after = text.lastIndexOf(" ", end + 50);
  const from = start <= 40 ? 0 : before < start ? before + 1 : start;
  const to = text.length - end <= 50 ? text.length : Math.max(after, end);
  return {
    found: text.slice(start, end),
    excerpt:
      (from ? "…" : "") + text.slice(from, to) + (to < text.length ? "…" : ""),
  };
}

export function searchSheets(
  sheets: SearchedSheet[],
  query: string,
): ContentHit[] {
  const phrase = tidy(plain(query));
  if (!phrase) return [];
  const terms = phrase.split(" ");
  return sheets.flatMap(({ book, sheet, name, texts }) => {
    if (!terms.every((word) => texts.some((t) => plainOf(t).includes(word))))
      return [];
    const score = (item: SheetText) =>
      plainOf(item).includes(phrase)
        ? Infinity
        : terms.filter((word) => plainOf(item).includes(word)).length;
    const best = texts.reduce((a, b) => (score(b) > score(a) ? b : a));
    const needle =
      score(best) === Infinity
        ? phrase
        : terms.find((word) => plainOf(best).includes(word))!;
    return [
      { book, sheet, name, object: best.object, ...excerpt(best.text, needle) },
    ];
  });
}
