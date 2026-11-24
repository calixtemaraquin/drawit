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
    /from (["'])perfect-freehand\1/,
    `from '${import.meta.resolve("perfect-freehand")}'`,
  );
  return import(
    `data:text/javascript;base64,${Buffer.from(resolved).toString("base64")}`
  );
}
