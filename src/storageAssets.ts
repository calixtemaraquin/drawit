import { t } from "./i18n";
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

const fromBase64 = (
  Uint8Array as unknown as {
    fromBase64?: (payload: string) => Uint8Array<ArrayBuffer>;
  }
).fromBase64;

function decodeSource(source: string) {
  const comma = source.indexOf(",");
  if (comma < 0) throw new Error(t("Invalid embedded image"));
  const header = source.slice(5, comma);
  const payload = source.slice(comma + 1);
  if (!/;base64$/i.test(header))
    return new TextEncoder().encode(decodeURIComponent(payload));
  if (fromBase64) return fromBase64(payload);
  const raw = atob(payload);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

function sourceType(source: string) {
  return source
    .slice(5, source.indexOf(","))
    .replace(/;base64$/i, "")
    .toLowerCase();
}

// Saves run after every edit. Hashing a large PDF each time would block the
// page, so identifiers are remembered for the sources of the previous save.
// Bytes are decoded again only when the store is missing the asset.
let knownIds = new Map<string, string>();

async function assetId(source: string) {
  const known = knownIds.get(source);
  if (known) return known;
  const digest = await crypto.subtle.digest("SHA-256", decodeSource(source));
  const hash = Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return sourceType(source) + "/" + hash;
}

function lazyAsset(source: string): BinaryAsset {
  return {
    type: sourceType(source),
    get bytes() {
      return decodeSource(source);
    },
  };
}

export async function externalizeImages<T>(value: T) {
  const sources = new Map<string, string>();
  mapSources(value, (source) => {
    if (DATA_ASSET.test(source)) sources.set(source, "");
    return source;
  });
  const assets = new Map<string, BinaryAsset>();
  for (const source of sources.keys()) {
    const id = await assetId(source);
    sources.set(source, id);
    assets.set(id, lazyAsset(source));
  }
  knownIds = sources;
  return {
    value: mapSources(value, (source) =>
      sources.has(source) ? PREFIX + sources.get(source) : source,
    ),
    assets,
  };
}

// The references written by the last save, without hashing anything again.
export function referenceKnownImages<T>(value: T) {
  return mapSources(value, (source) => {
    const id = knownIds.get(source);
    return id ? PREFIX + id : source;
  });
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
        throw new Error(t("Stored image not found"));
      references.set(key, await dataUrl(asset));
    }),
  );
  return mapSources(value, (source) => references.get(source) ?? source);
}

export function assetReferences(value: unknown, into = new Set<string>()) {
  mapSources(value, (source) => {
    if (source.startsWith(PREFIX)) into.add(source.slice(PREFIX.length));
    return source;
  });
  return into;
}

export function writeImages(
  store: IDBObjectStore,
  assets: Map<string, BinaryAsset>,
) {
  for (const [id, asset] of assets) {
    const request = store.getKey(id);
    request.onsuccess = () => {
      if (request.result === undefined)
        store.add({ bytes: asset.bytes, type: asset.type }, id);
    };
  }
}
