type BinaryAsset = { bytes: Uint8Array<ArrayBuffer>; type: string };
export type StoredAsset = Blob | BinaryAsset;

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
  return { hash, asset: { bytes, type } };
}

export async function externalizeImages<T>(value: T) {
  const sources = new Map<string, string>();
  mapSources(value, (source) => {
    if (DATA_ASSET.test(source)) sources.set(source, "");
    return source;
  });
  const assets = new Map<string, BinaryAsset>();
  for (const source of sources.keys()) {
    const { hash, asset } = await toAsset(source);
    const id = asset.type + "/" + hash;
    sources.set(source, id);
    assets.set(id, asset);
  }
  return {
    value: mapSources(value, (source) =>
      sources.has(source) ? PREFIX + sources.get(source) : source,
    ),
    assets,
  };
}

export async function dataUrl(asset: StoredAsset) {
  const bytes =
    asset instanceof Blob
      ? new Uint8Array(await asset.arrayBuffer())
      : asset.bytes;
  const chunks = [];
  for (let i = 0; i < bytes.length; i += 8192)
    chunks.push(String.fromCharCode(...bytes.subarray(i, i + 8192)));
  return `data:${asset.type};base64,${btoa(chunks.join(""))}`;
}

export async function embedImages<T>(
  value: T,
  getAsset: (id: string) => Promise<StoredAsset | undefined>,
): Promise<T> {
  const references = new Map<string, string>();
  mapSources(value, (source) => {
    if (source.startsWith(PREFIX)) references.set(source, "");
    return source;
  });
  await Promise.all(
    [...references.keys()].map(async (key) => {
      const asset = await getAsset(key.slice(PREFIX.length));
      if (
        !asset ||
        (!(asset instanceof Blob) && !(asset.bytes instanceof Uint8Array))
      )
        throw new Error("Stored image not found");
      references.set(key, await dataUrl(asset));
    }),
  );
  return mapSources(value, (source) => references.get(source) ?? source);
}

export function writeImages(
  store: IDBObjectStore,
  assets: Map<string, BinaryAsset>,
) {
  for (const [id, asset] of assets) {
    const request = store.getKey(id);
    request.onsuccess = () => {
      if (request.result === undefined) store.add(asset, id);
    };
  }
}
