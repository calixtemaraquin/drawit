import { createHash } from "node:crypto";
import { cp, readFile, readdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const worker = new URL("./sw.js", import.meta.url);
const fonts = new URL(
  "../node_modules/pdfjs-dist/standard_fonts/",
  import.meta.url,
);

export async function buildPwa(directory) {
  await cp(fonts, resolve(directory, "pdf-fonts"), { recursive: true });
  const files = [
    "index.html",
    "favicon.svg",
    "manifest.webmanifest",
    "icon-192.png",
    "icon-512.png",
    "icon-maskable.png",
    ...(await readdir(resolve(directory, "assets"))).map(
      (name) => `assets/${name}`,
    ),
    ...(await readdir(resolve(directory, "pdf-fonts")))
      .filter((name) => /\.(pfb|ttf)$/.test(name))
      .map((name) => `pdf-fonts/${name}`),
  ].sort();
  const source = await readFile(worker, "utf8");
  const hash = createHash("sha256").update(source);
  for (const file of files)
    hash.update(file).update(await readFile(resolve(directory, file)));
  const bundle = { revision: hash.digest("hex").slice(0, 20), files };
  await writeFile(
    resolve(directory, "service-worker.js"),
    `const bundle = ${JSON.stringify(bundle)};\n${source}`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await buildPwa(resolve(process.argv[2] ?? "dist"));
