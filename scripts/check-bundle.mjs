import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { gzipSync } from "node:zlib";

// Every visit downloads the entry script; MathJax, OCR and PDF.js load on demand.
const budget = { raw: 850_000, gzip: 280_000 };

const directory = resolve(process.argv[2] ?? "dist");
const html = await readFile(resolve(directory, "index.html"), "utf8");
const entry = html.match(/<script[^>]*src="\.?\/?([^"]+\.js)"/)?.[1];
if (!entry) throw new Error("Entry script not found.");
const code = await readFile(resolve(directory, entry));
const size = { raw: code.length, gzip: gzipSync(code, { level: 9 }).length };
const kb = (bytes) => `${(bytes / 1000).toFixed(1)} kB`;

console.log(`${entry}: ${kb(size.raw)}, ${kb(size.gzip)} gzip`);
if (size.raw > budget.raw || size.gzip > budget.gzip) {
  console.error(`Over budget: ${kb(budget.raw)}, ${kb(budget.gzip)} gzip.`);
  process.exit(1);
}
