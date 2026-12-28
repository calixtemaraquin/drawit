import { locale, t } from "./i18n";
const requestedKey = "drawit.storage-requested";
let requested = false;
let activeRequest: Promise<boolean> | undefined;
let holds = 0;
let resume: (() => void) | undefined;

export function requestPersistentStorage() {
  if (activeRequest) return activeRequest;
  const storage = navigator.storage;
  if (!storage?.persist) return Promise.resolve(false);
  requested = true;
  try {
    localStorage.setItem(requestedKey, "1");
  } catch {}
  activeRequest = storage.persist().finally(() => {
    activeRequest = undefined;
  });
  return activeRequest;
}

export function postponeStoragePrompt() {
  holds++;
  return () => {
    if (--holds === 0) {
      resume?.();
      resume = undefined;
    }
  };
}

export function supportsWebWorker(protocol: string, secure: boolean) {
  return secure && (protocol === "http:" || protocol === "https:");
}

export function requestStoragePersistence() {
  const storage = navigator.storage;
  if (
    requested ||
    !storage?.persist ||
    navigator.userActivation?.hasBeenActive === false ||
    !supportsWebWorker(location.protocol, isSecureContext)
  )
    return;
  requested = true;
  try {
    if (localStorage.getItem(requestedKey)) return;
  } catch {}
  void (async () => {
    try {
      if (await storage.persisted?.()) return;
      while (holds)
        await new Promise<void>((resolve) => {
          resume = resolve;
        });
      await requestPersistentStorage();
    } catch {}
  })();
}

export async function storageStatus(storage?: StorageManager) {
  const [persistence, estimate] = await Promise.allSettled([
    storage?.persisted?.(),
    storage?.estimate?.(),
  ]);
  const persisted =
    persistence.status === "fulfilled" ? persistence.value : undefined;
  const info = estimate.status === "fulfilled" ? estimate.value : undefined;
  const usage = info?.usage;
  const available =
    info?.quota === undefined || usage === undefined
      ? undefined
      : Math.max(0, info.quota - usage);
  return { persisted, usage, available };
}

export function storageSize(bytes?: number) {
  if (bytes === undefined || !Number.isFinite(bytes)) return t("Unavailable");
  const units = ["byte", "kilobyte", "megabyte", "gigabyte", "terabyte"];
  let value = bytes;
  let index = 0;
  while (index < units.length - 1 && value >= 1000) {
    index++;
    value /= 1000;
  }
  return value.toLocaleString(locale, {
    style: "unit",
    unit: units[index],
    maximumFractionDigits: 1,
  });
}
