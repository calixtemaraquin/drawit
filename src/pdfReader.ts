let workerUrl: Promise<string> | undefined;

export async function startPdf(data: Uint8Array) {
  workerUrl ??= import("pdfjs-dist/build/pdf.worker.min.mjs?raw").then(
    ({ default: source }) =>
      URL.createObjectURL(new Blob([source], { type: "text/javascript" })),
  );
  const [pdfjs, url] = await Promise.all([import("pdfjs-dist"), workerUrl]);
  pdfjs.GlobalWorkerOptions.workerSrc = url;
  return pdfjs.getDocument({
    data,
    useSystemFonts: true,
    standardFontDataUrl:
      import.meta.env.PROD && import.meta.env.MODE !== "standalone"
        ? new URL("pdf-fonts/", document.baseURI).href
        : undefined,
    isEvalSupported: false,
  });
}

export function pdfSourceBytes(source: string) {
  const raw = atob(source.slice(source.indexOf(",") + 1));
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}
