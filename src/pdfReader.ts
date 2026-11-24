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
    isEvalSupported: false,
  });
}
