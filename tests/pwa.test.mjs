import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { loadSource } from "./load-source.mjs";

const { supportsWebWorker, storageStatus, storageSize } = await loadSource(
  "../src/storageStatus.ts",
);

test("registers only in a secure web context", () => {
  assert.equal(supportsWebWorker("http:", true), true);
  assert.equal(supportsWebWorker("https:", true), true);
  assert.equal(supportsWebWorker("https:", false), false);
  assert.equal(supportsWebWorker("file:", true), false);
});

test("reports storage persistence and available space independently", async () => {
  const status = await storageStatus({
    persisted: async () => false,
    estimate: async () => ({ usage: 1024, quota: 4096 }),
  });
  assert.deepEqual(status, { persisted: false, usage: 1024, available: 3072 });
  assert.equal(storageSize(status.available), "3.1 kB");
  assert.deepEqual(
    await storageStatus({
      persisted: async () => true,
      estimate: async () => {
        throw new Error("Unavailable");
      },
    }),
    { persisted: true, usage: undefined, available: undefined },
  );
  assert.equal(storageSize(undefined), "Unavailable");
});

test("only precaches the release allowlist and prefers online HTML", async () => {
  const source = await readFile(
    new URL("../scripts/sw.js", import.meta.url),
    "utf8",
  );
  const scope = "https://drawit.test/studio/";
  const files = [
    "index.html",
    "assets/app-abc.js",
    "pdf-fonts/LiberationSans-Regular.ttf",
  ];
  const installed = new Map();
  const listeners = new Map();
  let online = true;
  const cache = {
    async addAll(requests) {
      for (const { url } of requests)
        installed.set(url, new Response("cached"));
    },
    async match(request) {
      return installed.get(request.url ?? request)?.clone();
    },
  };
  runInNewContext(source, {
    bundle: { revision: "release", files },
    self: {
      registration: { scope },
      addEventListener: (event, listener) => listeners.set(event, listener),
    },
    caches: { open: async () => cache, keys: async () => [] },
    Request,
    Response,
    URL,
    fetch: async () => {
      if (!online) throw new Error("Offline");
      return new Response("fresh");
    },
  });
  let installing;
  listeners.get("install")({
    waitUntil: (pending) => {
      installing = pending;
    },
  });
  await installing;
  assert.deepEqual(
    [...installed.keys()],
    files.map((file) => scope + file),
  );
  function request(url, mode, method = "GET") {
    let result;
    listeners.get("fetch")({
      request: { url, mode, method },
      respondWith: (response) => {
        result = response;
      },
    });
    return result;
  }
  assert.equal(await (await request(scope, "navigate")).text(), "fresh");
  assert.equal(
    await (await request(scope + "assets/app-abc.js")).text(),
    "cached",
  );
  assert.equal(request(scope + "project.drawit.json"), undefined);
  assert.equal(request(scope + "index.html", "navigate", "POST"), undefined);
  assert.equal(request("https://other.test/assets/app-abc.js"), undefined);
  online = false;
  assert.equal(await (await request(scope, "navigate")).text(), "cached");
  assert.equal(installed.size, files.length);
});
