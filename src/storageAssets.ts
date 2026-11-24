const PREFIX = "drawit-asset:";
const DATA_ASSET = /^data:(?:image\/|application\/pdf;base64,)/i;
function mapSources<T>(value: T, map: (source: string) => string): T {
  if (!value || typeof value !== "object") return value;
  if (Array.isArray(value)) {
    let copy: unknown[] | undefined;
    value.forEach((item, index) => {
      const next = mapSources(item, map);
      if (next !== item) (copy ??= value.slice())[index] = next;
    });
    return (copy ?? value) as T;
  }
  const record = value as Record<string, unknown>;
  let copy: Record<string, unknown> | undefined;
  for (const key in record) {
    if (!Object.hasOwn(record, key)) continue;
    const item = record[key];
    const next =
      key === "src" && typeof item === "string"
        ? map(item)
        : mapSources(item, map);
    if (next !== item) (copy ??= { ...record })[key] = next;
  }
  return (copy ?? value) as T;
}

async function toAsset(source: string) {
  const comma = source.indexOf(",");
  if (comma < 0) throw new Error("Invalid embedded image");
  const header = source.slice(5, comma);
  const payload = source.slice(comma + 1);
  const bytes = /;base64$/i.test(header)
    ? Uint8Array.from(atob(payload), (char) => char.charCodeAt(0))
    : new TextEncoder().encode(decodeURIComponent(payload));
  const type = header.replace(/;base64$/i, "").toLowerCase();
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const hash = Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return { hash, blob: new Blob([bytes], { type }) };
}

export async function externalizeImages<T>(value: T) {
  const sources = new Map<string, string>();
  mapSources(value, (source) => {
    if (DATA_ASSET.test(source)) sources.set(source, "");
    return source;
  });
  const blobs = new Map<string, Blob>();
  for (const source of sources.keys()) {
    const { hash, blob } = await toAsset(source);
    const id = blob.type + "/" + hash;
    sources.set(source, id);
    blobs.set(id, blob);
  }
  return {
    value: mapSources(value, (source) =>
      sources.has(source) ? PREFIX + sources.get(source) : source,
    ),
    blobs,
  };
}

export async function dataUrl(blob: Blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const chunks = [];
  for (let i = 0; i < bytes.length; i += 8192)
    chunks.push(String.fromCharCode(...bytes.subarray(i, i + 8192)));
  return `data:${blob.type};base64,${btoa(chunks.join(""))}`;
}

export async function embedImages<T>(
  value: T,
  getBlob: (id: string) => Promise<Blob | undefined>,
): Promise<T> {
  const references = new Map<string, string>();
  mapSources(value, (source) => {
    if (source.startsWith(PREFIX)) references.set(source, "");
    return source;
  });
  await Promise.all(
    [...references.keys()].map(async (key) => {
      const blob = await getBlob(key.slice(PREFIX.length));
      if (!(blob instanceof Blob)) throw new Error("Stored image not found");
      references.set(key, await dataUrl(blob));
    }),
  );
  return mapSources(value, (source) => references.get(source) ?? source);
}

export function writeImages(store: IDBObjectStore, blobs: Map<string, Blob>) {
  for (const [id, blob] of blobs) {
    const request = store.getKey(id);
    request.onsuccess = () => {
      if (request.result === undefined) store.add(blob, id);
    };
  }
}
