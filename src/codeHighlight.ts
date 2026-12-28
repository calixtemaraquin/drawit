import { t } from "./i18n";

export type CodeKind = "comment" | "string" | "number" | "keyword" | "call";
export type CodePiece = { text: string; kind?: CodeKind };

export const BACKGROUND = "#f6f6f8";
export const INKS: Record<CodeKind | "plain", string> = {
  plain: "#1c1c1f",
  comment: "#5f6470",
  string: "#0a6640",
  number: "#0550ae",
  keyword: "#a01668",
  call: "#6639ba",
};

type Syntax = {
  label: string;
  comment?: string;
  string?: string;
  // Keywords that are not plain words.
  mark?: string;
  words?: string;
  ignoreCase?: boolean;
};

// Something left open runs to the end of the text, or of the line for a string.
const END = String.raw`(?![\s\S])`;
const DOUBLE = String.raw`"(?:\\.|[^"\\\n])*"?`;
const SINGLE = String.raw`'(?:\\.|[^'\\\n])*'?`;
const C_COMMENT = String.raw`\/\/.*|\/\*[\s\S]*?(?:\*\/|${END})`;

const SYNTAXES = {
  python: {
    label: "Python",
    comment: "#.*",
    string: String.raw`"""[\s\S]*?(?:"""|${END})|'''[\s\S]*?(?:'''|${END})|${DOUBLE}|${SINGLE}`,
    words:
      "and as assert async await break class continue def del elif else except False finally for from global if import in is lambda None nonlocal not or pass raise return True try while with yield",
  },
  c: {
    label: "C, C++",
    comment: C_COMMENT,
    string: `${DOUBLE}|${SINGLE}`,
    mark: String.raw`^[ \t]*#[ \t]*\w+`,
    words:
      "auto bool break case catch char class const constexpr continue default delete do double else enum extern false float for if inline int long namespace new nullptr NULL operator private protected public register return short signed sizeof static struct switch template this throw true try typedef typename union unsigned using virtual void volatile while",
  },
  java: {
    label: "Java",
    comment: C_COMMENT,
    string: `${DOUBLE}|${SINGLE}`,
    words:
      "abstract assert boolean break byte case catch char class continue default do double else enum extends false final finally float for if implements import instanceof int interface long new null package private protected public record return short static super switch synchronized this throw throws true try var void while",
  },
  javascript: {
    label: "JavaScript, TypeScript",
    comment: C_COMMENT,
    string: String.raw`${DOUBLE}|${SINGLE}|\x60(?:\\[\s\S]|[^\\\x60])*\x60?`,
    words:
      "as async await break case catch class const continue default delete do else enum export extends false finally for from function if implements import in instanceof interface let new null of return static super switch this throw true try type typeof undefined var void while yield",
  },
  ocaml: {
    label: "OCaml",
    comment: String.raw`\(\*[\s\S]*?(?:\*\)|${END})`,
    // 'a is a type, 'a' is a letter.
    string: String.raw`${DOUBLE}|'(?:\\[^'\n]+|[^'\\\n])'`,
    words:
      "and as begin do done downto else end exception false for fun function if in let match module mutable not of open rec sig struct then to true try type val when while with",
  },
  sql: {
    label: "SQL",
    comment: String.raw`--.*|\/\*[\s\S]*?(?:\*\/|${END})`,
    string: String.raw`'(?:''|[^'\n])*'?`,
    ignoreCase: true,
    words:
      "all alter and as asc avg between by case check count create cross default delete desc distinct drop else end exists foreign from full group having if in index inner insert intersect into is join key left like limit max min minus natural not null on or order outer primary references right select set sum table then union unique update using values view when where with",
  },
  shell: {
    label: "Shell",
    comment: String.raw`(?<!\S)#.*`,
    string: `${DOUBLE}|${SINGLE}`,
    words:
      "break case cd continue do done echo elif else esac exit export fi for function if in local read return set shift then until while",
  },
  html: {
    label: "HTML",
    comment: `<!--[\\s\\S]*?(?:-->|${END})`,
    string: String.raw`(?<==)"[^"]*"|(?<==)'[^']*'`,
    mark: String.raw`<!?\/?[a-zA-Z][\w:.\-]*>?|\/?>`,
  },
  pseudo: {
    label: t("Pseudocode (French)"),
    comment: String.raw`\/\/.*`,
    string: DOUBLE,
    mark: String.raw`jusqu['’]à(?!\p{L})`,
    ignoreCase: true,
    words:
      "à afficher algorithme allant alors booléen chaîne de début écrire entier et faire faux fin finpour finsi fintantque fonction lire non ou pour procédure que réel renvoyer répéter retourner saisir si sinon sinonsi tableau tant tantque variable variables vrai",
  },
  text: { label: t("Plain text") },
} satisfies Record<string, Syntax>;

export type CodeLanguage = keyof typeof SYNTAXES;
export const LANGUAGES = Object.entries(SYNTAXES).map(([id, { label }]) => ({
  id: id as CodeLanguage,
  label,
}));

function reader({ comment, string, mark, words, ignoreCase }: Syntax) {
  const name = String.raw`[\p{L}_$][\p{L}\p{N}_$]*`;
  const rules = {
    comment,
    string,
    keyword: mark,
    number: words && String.raw`\d\w*(?:\.\d\w*)?`,
    call: words && String.raw`${name}(?=[ \t]*\()`,
    word: words && name,
  };
  return new RegExp(
    Object.entries(rules)
      .flatMap(([kind, rule]) => (rule ? `(?<${kind}>${rule})` : []))
      .join("|"),
    ignoreCase ? "gimu" : "gmu",
  );
}

// Cuts a source into pieces, each with what it is: enough to read a listing,
// without the weight of a real parser.
export function colorize(source: string, language: CodeLanguage): CodePiece[] {
  // A book from another version may name a language this one does not know.
  const syntax: Syntax = SYNTAXES[language] ?? SYNTAXES.text;
  if (!syntax.comment) return [{ text: source }];
  const plain = (word: string) =>
    syntax.ignoreCase ? word.toLowerCase() : word;
  const words = new Set(syntax.words?.split(" "));
  const pieces: CodePiece[] = [];
  let at = 0;
  for (const match of source.matchAll(reader(syntax))) {
    const [text] = match;
    const [found] = Object.entries(match.groups!).find(
      ([, value]) => value !== undefined,
    )!;
    const kind = words.has(plain(text))
      ? "keyword"
      : found === "word"
        ? undefined
        : (found as CodeKind);
    if (!kind) continue;
    if (match.index > at) pieces.push({ text: source.slice(at, match.index) });
    pieces.push({ text, kind });
    at = match.index + text.length;
  }
  if (at < source.length) pieces.push({ text: source.slice(at) });
  return pieces;
}
