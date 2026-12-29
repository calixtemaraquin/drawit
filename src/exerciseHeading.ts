// Apart from the detection, which only loads with a PDF: the sidebar needs these.

// Keyword headings, from the widest to the narrowest. Numbered headings such
// as "2. Entiers signés" sit below them.
export const KEYWORD_RANKS: Record<string, number> = {
  partie: 0,
  part: 0,
  problème: 1,
  probleme: 1,
  problem: 1,
  exercice: 1,
  exercices: 1,
  exercise: 1,
  exo: 1,
  "ex.": 1,
  activité: 1,
  activite: 1,
  application: 1,
  question: 2,
  "q.": 2,
};
export const NUMBERED_RANK = 3;
export const KEYWORD =
  /^\s*([A-Za-zÀ-ÖØ-öø-ÿ]+\.?)\s*(?:n\s*[°o]\s*\.?\s*)?(\d{1,3}|[IVXLC]{1,6}|[A-Z])(?=$|[\s.:)\-–—/,])/;
export const NUMBERED = /^\s*(\d{1,2})(?:[.)]\s*|\s+)(?=[A-Za-zÀ-ÖØ-öø-ÿ«"'(])/;
// A line of a list, whatever follows its number: "2. 3x + 1 = 0", but not "2.5".
export const LISTED = /^\s*(\d{1,2})\s?[.)](?!\d)/;

// How wide a block the heading opens, the widest first.
export function headingRank(text: string) {
  const keyword = text.match(KEYWORD)?.[1].toLowerCase();
  return (
    (keyword ? KEYWORD_RANKS[keyword] : undefined) ??
    (NUMBERED.test(text) || LISTED.test(text) ? NUMBERED_RANK : undefined)
  );
}

// Short sheet name without the points: "1. Conversions entre bases / 2
// points" becomes "1. Conversions entre bases".
export function exerciseName(title: string) {
  const short = title
    .replace(
      /\s*(?:[/–—-]\s*)?\(?\s*\d+(?:[.,]\d+)?\s*(?:pts?|points?)\s*\)?\s*$/i,
      "",
    )
    .trim();
  const name = short.length >= 3 ? short : title;
  if (name.length <= 40) return name;
  const cut = name.slice(0, 40);
  return `${cut.slice(0, cut.lastIndexOf(" ") > 20 ? cut.lastIndexOf(" ") : 40).trim()}…`;
}
