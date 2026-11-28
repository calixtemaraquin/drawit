import { t } from "./i18n";

// A small parser for formulas such as "sin(x) * cos(y)" or "x^2 - y^2".
// It never evaluates code: the text becomes a tree of known operations.

type Node =
  | { kind: "number"; value: number }
  | { kind: "variable"; name: string }
  | { kind: "unary"; operand: Node }
  | { kind: "binary"; operator: string; left: Node; right: Node }
  | { kind: "call"; name: string; argument: Node };

const FUNCTIONS: Record<string, (value: number) => number> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  asin: Math.asin,
  acos: Math.acos,
  atan: Math.atan,
  sinh: Math.sinh,
  cosh: Math.cosh,
  tanh: Math.tanh,
  exp: Math.exp,
  ln: Math.log,
  log: Math.log10,
  sqrt: Math.sqrt,
  abs: Math.abs,
  floor: Math.floor,
  ceil: Math.ceil,
  round: Math.round,
  sign: Math.sign,
};
const CONSTANTS: Record<string, number> = { pi: Math.PI, e: Math.E };

type Token = { type: "number" | "name" | "symbol"; text: string; at: number };

export class ExpressionError extends Error {
  constructor(
    message: string,
    readonly at: number,
  ) {
    super(message);
  }
}

function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  const pattern =
    /\s*(?:(\d+(?:[.,]\d+)?|[.,]\d+)|([A-Za-zπ]+)|(\*\*|[-+*/^()×·÷]))/y;
  let index = 0;
  while (index < source.length) {
    pattern.lastIndex = index;
    const match = pattern.exec(source);
    if (!match) {
      if (/^\s*$/.test(source.slice(index))) break;
      throw new ExpressionError(
        t("Unexpected “{text}”", { text: source.slice(index).trim()[0] }),
        index,
      );
    }
    const at =
      index + match[0].length - (match[1] ?? match[2] ?? match[3]).length;
    if (match[1])
      tokens.push({ type: "number", text: match[1].replace(",", "."), at });
    else if (match[2]) tokens.push({ type: "name", text: match[2], at });
    else
      tokens.push({
        type: "symbol",
        text:
          match[3] === "**"
            ? "^"
            : match[3] === "×" || match[3] === "·"
              ? "*"
              : match[3] === "÷"
                ? "/"
                : match[3],
        at,
      });
    index = pattern.lastIndex;
  }
  return tokens;
}

export function parseExpression(source: string, variables: string[]): Node {
  const tokens = tokenize(source);
  let position = 0;
  const peek = () => tokens[position];
  const next = () => tokens[position++];
  const fail = (message: string): never => {
    throw new ExpressionError(message, peek()?.at ?? source.length);
  };
  const startsFactor = (token: Token | undefined) =>
    !!token && (token.type !== "symbol" || token.text === "(");

  function sum(): Node {
    let left = product();
    while (peek()?.text === "+" || peek()?.text === "-") {
      const operator = next().text;
      left = { kind: "binary", operator, left, right: product() };
    }
    return left;
  }
  function product(): Node {
    let left = unary();
    for (;;) {
      const token = peek();
      if (token?.text === "*" || token?.text === "/") {
        next();
        left = { kind: "binary", operator: token.text, left, right: unary() };
      } else if (startsFactor(token)) {
        // Implicit multiplication: 2x, 3(x + 1), x y.
        left = { kind: "binary", operator: "*", left, right: power() };
      } else return left;
    }
  }
  function unary(): Node {
    if (peek()?.text === "-") {
      next();
      return { kind: "unary", operand: unary() };
    }
    if (peek()?.text === "+") next();
    return power();
  }
  function power(): Node {
    const base = atom();
    if (peek()?.text === "^") {
      next();
      return { kind: "binary", operator: "^", left: base, right: unary() };
    }
    return base;
  }
  function atom(): Node {
    const token = next();
    if (!token) return fail(t("The formula ends too early."));
    if (token.type === "number")
      return { kind: "number", value: Number(token.text) };
    if (token.text === "(") {
      const inner = sum();
      if (next()?.text !== ")") fail(t("A closing parenthesis is missing."));
      return inner;
    }
    if (token.type === "name") {
      const name = token.text === "π" ? "pi" : token.text.toLowerCase();
      if (name in FUNCTIONS) {
        const argument =
          peek()?.text === "("
            ? atom()
            : peek()
              ? power()
              : fail(t("A value is missing."));
        return { kind: "call", name, argument };
      }
      if (variables.includes(name)) return { kind: "variable", name };
      if (name in CONSTANTS) return { kind: "number", value: CONSTANTS[name] };
      // "xy" means x times y.
      if ([...name].every((letter) => variables.includes(letter)))
        return [...name]
          .map((letter): Node => ({ kind: "variable", name: letter }))
          .reduce((left, right) => ({
            kind: "binary",
            operator: "*",
            left,
            right,
          }));
      throw new ExpressionError(
        t("Unknown name “{text}”", { text: token.text }),
        token.at,
      );
    }
    throw new ExpressionError(
      t("Unexpected “{text}”", { text: token.text }),
      token.at,
    );
  }

  if (!tokens.length) fail(t("Type a formula."));
  const tree = sum();
  if (position < tokens.length)
    throw new ExpressionError(
      t("Unexpected “{text}”", { text: tokens[position].text }),
      tokens[position].at,
    );
  return tree;
}

function evaluate(node: Node, values: Record<string, number>): number {
  switch (node.kind) {
    case "number":
      return node.value;
    case "variable":
      return values[node.name];
    case "unary":
      return -evaluate(node.operand, values);
    case "call":
      return FUNCTIONS[node.name](evaluate(node.argument, values));
    case "binary": {
      const left = evaluate(node.left, values);
      const right = evaluate(node.right, values);
      switch (node.operator) {
        case "+":
          return left + right;
        case "-":
          return left - right;
        case "*":
          return left * right;
        case "/":
          return left / right;
        default:
          return left ** right;
      }
    }
  }
}

export function compileExpression(source: string, variables: string[]) {
  const tree = parseExpression(source, variables);
  return (values: Record<string, number>) => evaluate(tree, values);
}
