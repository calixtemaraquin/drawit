import { readFile, writeFile, rm } from "node:fs/promises";
import { resolve } from "node:path";

const directory = resolve(process.argv[2] ?? "dist/portable");
let html = await readFile(resolve(directory, "index.html"), "utf8");
const script = html.match(/<script[^>]*src="([^"]+)"[^>]*><\/script>/);
const style = html.match(/<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/);
if (!script || !style) throw new Error("Build files not found.");
const js = await readFile(
  resolve(directory, script[1].replace(/^\//, "")),
  "utf8",
);
const css = await readFile(
  resolve(directory, style[1].replace(/^\//, "")),
  "utf8",
);
const icon = await readFile(resolve(directory, "favicon.svg"), "utf8");
const licenses = await readFile(resolve(directory, "licenses.md"), "utf8");
html = html.replace(
  script[0],
  () =>
    `<script type="module">${js.replace(/<\/script/gi, "<\\/script")}</script>`,
);
html = html.replace(style[0], () => `<style>${css}</style>`);
html = html.replace(
  /href="(?:\.\/|\/)favicon\.svg"/,
  `href="data:image/svg+xml,${encodeURIComponent(icon)}"`,
);
html = html.replace(/ *<link rel="manifest"[^>]*>\r?\n/, "");
// This file travels alone, so it carries the licences of its libraries.
html += `<!--\n${licenses.replaceAll("-->", "->")}\n-->\n`;
await writeFile(resolve(process.argv[3] ?? "dist/Drawit.html"), html);
await rm(directory, { recursive: true, force: true });
console.log("Standalone build: dist/Drawit.html");
