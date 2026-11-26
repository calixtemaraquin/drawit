import { readFile } from "node:fs/promises";
import ts from "typescript";

const urls = new Map();

// Transpiles a TypeScript module and its relative imports to data URLs.
async function moduleUrl(url) {
  let pending = urls.get(url.href);
  if (!pending) {
    pending = (async () => {
      const path = url.pathname.endsWith(".ts")
        ? url
        : new URL(url.href + ".ts");
      const source = await readFile(path, "utf8");
      const { outputText } = ts.transpileModule(source, {
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
        },
      });
      let resolved = outputText.replace(
        /from (["'])(fabric|pdf-lib|perfect-freehand)\1/g,
        (_, quote, name) => `from ${quote}${import.meta.resolve(name)}${quote}`,
      );
      for (const [match, quote, relative] of resolved.matchAll(
        /from (["'])(\.\.?\/[^"']+)\1/g,
      )) {
        const dependency = await moduleUrl(new URL(relative, path));
        resolved = resolved.replace(
          match,
          `from ${quote}${dependency}${quote}`,
        );
      }
      return `data:text/javascript;base64,${Buffer.from(resolved).toString("base64")}`;
    })();
    urls.set(url.href, pending);
  }
  return pending;
}

export async function loadSource(path) {
  return import(await moduleUrl(new URL(path, import.meta.url)));
}
