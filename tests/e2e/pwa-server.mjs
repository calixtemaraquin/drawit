import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { buildPwa } from "../../scripts/pwa.mjs";

const run = promisify(execFile);
const port = 5211;
const directory = await mkdtemp(join(tmpdir(), "drawit-pwa-"));
const web = join(directory, "web");
const portable = join(directory, "portable");
const standalone = join(directory, "Drawit.html");
const vite = resolve("node_modules/vite/bin/vite.js");
await Promise.all([
  run(process.execPath, [vite, "build", "--outDir", web]).then(() =>
    buildPwa(web),
  ),
  run(process.execPath, [
    vite,
    "build",
    "--mode",
    "standalone",
    "--outDir",
    portable,
  ]).then(() =>
    run(process.execPath, ["scripts/standalone.mjs", portable, standalone]),
  ),
]);

const revisions = new Set();
const offline = new Set();
const mime = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".webmanifest": "application/manifest+json",
};

const server = createServer(async (request, response) => {
  const url = new URL(request.url, `http://127.0.0.1:${port}`);
  if (url.pathname === "/standalone")
    return response.end(pathToFileURL(standalone).href);
  const [, scope, ...segments] = url.pathname.split("/");
  if (!/^[a-f0-9-]{36}$/.test(scope)) {
    response.writeHead(url.pathname === "/" ? 200 : 404);
    return response.end();
  }
  const relative = segments.join("/") || "index.html";
  if (request.method === "POST" && relative === "advance-release") {
    revisions.add(scope);
    return response.end();
  }
  if (request.method === "POST" && relative === "disconnect") {
    offline.add(scope);
    return response.end();
  }
  if (offline.has(scope)) return request.socket.destroy();
  const file = resolve(web, relative);
  if (!file.startsWith(web + sep)) {
    response.writeHead(404);
    return response.end();
  }
  try {
    let body = await readFile(file);
    if (relative === "index.html") {
      const release = revisions.has(scope) ? "2" : "1";
      body = body
        .toString()
        .replace(
          "</head>",
          `<meta name="drawit-test-release" content="${release}"></head>`,
        );
    } else if (relative === "service-worker.js" && revisions.has(scope)) {
      body = body
        .toString()
        .replace(/"revision":"[a-f0-9]+"/, '"revision":"test-release-2"');
    }
    response.writeHead(200, {
      "Content-Type": mime[extname(file)] || "application/octet-stream",
      "Cache-Control": "no-store",
    });
    response.end(body);
  } catch {
    response.writeHead(404);
    response.end();
  }
});
server.listen(port, "127.0.0.1");

for (const signal of ["SIGTERM", "SIGINT"])
  process.on(signal, () => {
    server.closeAllConnections();
    server.close(async () => {
      await rm(directory, { force: true, recursive: true });
      process.exit(0);
    });
  });
