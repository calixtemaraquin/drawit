import { readFile } from "node:fs/promises";
import ts from "typescript";

export async function loadSource(path) {
  const source = await readFile(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
  });
  const resolved = outputText.replace(
    /from (["'])(fabric|pdf-lib|perfect-freehand)\1/g,
    (_, quote, name) => `from ${quote}${import.meta.resolve(name)}${quote}`,
  );
  return import(
    `data:text/javascript;base64,${Buffer.from(resolved).toString("base64")}`
  );
}
