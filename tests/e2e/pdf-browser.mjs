import {
  Ellipse,
  FabricImage,
  Group,
  Line,
  Path,
  Rect,
  Text,
  util,
} from "fabric";
import { OPS, GlobalWorkerOptions, getDocument } from "pdfjs-dist";
import { createPdf, openPdf, pdfSheets, renderPage } from "../../src/documents";
import { blankPage, normalizeProject } from "../../src/project";

const noop = () => {};

export async function pdfDocument(bytes, callback) {
  const { default: worker } =
    await import("pdfjs-dist/build/pdf.worker.min.mjs?raw");
  const url = URL.createObjectURL(
    new Blob([worker], { type: "text/javascript" }),
  );
  GlobalWorkerOptions.workerSrc = url;
  const task = getDocument({
    data: bytes,
    useSystemFonts: true,
    isEvalSupported: false,
  });
  try {
    return await callback(await task.promise);
  } finally {
    await task.destroy();
    URL.revokeObjectURL(url);
  }
}

// The words of the first page, and the fonts that draw them.
export function pdfText(bytes) {
  return pdfDocument(bytes, async (pdf) => {
    const page = await pdf.getPage(1);
    const { items } = await page.getTextContent();
    await page.getOperatorList();
    const names = new Set(items.map(({ fontName }) => fontName));
    return {
      text: items.map(({ str }) => str).join(""),
      fonts: [...names].map((name) => page.commonObjs.get(name).name),
    };
  });
}

export const textWidths = async (sheet) =>
  (await util.enlivenObjects(sheet.json.objects)).map(({ width }) => width);

export async function readSheets(bytes) {
  const pdf = await openPdf(
    new File([Uint8Array.from(bytes)], "fixture.pdf", {
      type: "application/pdf",
    }),
  );
  try {
    const pages = Array.from({ length: pdf.pageCount }, (_, i) => i + 1);
    return await pdfSheets(pdf, pages, noop);
  } finally {
    await pdf.destroy();
  }
}

function imageCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

async function annotations(sheet) {
  const img = imageCanvas(16, 12);
  const ctx = img.getContext("2d");
  ctx.fillStyle = "#380cbb";
  ctx.fillRect(1, 1, 13, 8);
  const image = await FabricImage.fromURL(img.toDataURL("image/png"));
  image.set({ left: 220, top: 142, scaleX: 1.5, scaleY: 1.5, angle: 10 });
  const masked = new Rect({
    left: 94,
    top: 183,
    width: 82,
    height: 18,
    fill: "#051827",
    clipPath: new Path("M -8 -12 H 8 V 12 H -8 Z", {
      inverted: true,
      fill: "#000000",
      strokeWidth: 0,
    }),
  });
  const label = new Text("Cell A1", {
    left: 210,
    top: 210,
    fontFamily: "Arial",
    fontSize: 15,
    fill: "#1d282f",
  });
  const table = new Group([
    new Line([205, 206, 290, 206], { stroke: "#1d282f", strokeWidth: 2 }),
    new Line([205, 206, 205, 241], { stroke: "#1d282f", strokeWidth: 2 }),
    label,
  ]);
  sheet.json = {
    objects: [
      new Path("M 95 150 Q 121 137 154 151 L 153 154 Q 122 143 95 154 Z", {
        fill: "#182333",
        strokeWidth: 0,
      }),
      new Path("M 185 62 H 287 V 75 H 185 Z", {
        fill: "#ffdc51",
        opacity: 0.3,
        strokeWidth: 0,
      }),
      new Rect({
        left: 100,
        top: 111,
        angle: 11,
        width: 55,
        height: 23,
        rx: 3,
        ry: 3,
        fill: "#d00022",
        strokeWidth: 0,
      }),
      new Ellipse({ left: 175, top: 115, rx: 16, ry: 8, fill: "#2f6b55" }),
      new Text("Vector note", {
        left: 85,
        top: 69,
        fontFamily: "Arial",
        fontSize: 20,
        fill: "#26324b",
      }),
      new Text("Greek Ω", {
        left: 223,
        top: 177,
        fontFamily: "Arial",
        fontSize: 16,
        fill: "#26324b",
      }),
      table,
      masked,
      image,
    ].map((object) => object.toObject()),
  };
}

async function pixels(page, sheet) {
  const viewport = page.getViewport({ scale: 1 });
  const canvas = imageCanvas(
    Math.round(viewport.width),
    Math.round(viewport.height),
  );
  const ctx = canvas.getContext("2d");
  await page.render({ canvasContext: ctx, viewport }).promise;
  const rendered = await renderPage(sheet);
  const expectedImage = imageCanvas(canvas.width, canvas.height);
  const expectedContext = expectedImage.getContext("2d");
  expectedContext.drawImage(rendered, 0, 0, canvas.width, canvas.height);
  const actual = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const expected = expectedContext.getImageData(
    0,
    0,
    canvas.width,
    canvas.height,
  ).data;
  let mismatch = 0,
    redExpected = 0,
    redActual = 0,
    redOverlap = 0;
  for (let j = 0; j < actual.length; j += 4) {
    const error = Math.max(
      ...[0, 1, 2].map((offset) =>
        Math.abs(actual[j + offset] - expected[j + offset]),
      ),
    );
    mismatch += Number(error > 32);
    const isRed = (data) =>
      data[j] > 160 && data[j + 1] < 45 && data[j + 2] < 70;
    const a = isRed(actual),
      b = isRed(expected);
    redActual += Number(a);
    redExpected += Number(b);
    redOverlap += Number(a && b);
  }
  rendered.width = expectedImage.width = canvas.width = 0;
  return {
    mismatch: mismatch / (actual.length / 4),
    redDice: (2 * redOverlap) / (redActual + redExpected),
  };
}

export async function vectorFixture(bytes) {
  const sheets = await readSheets(bytes);
  await annotations(sheets[0]);
  await annotations(sheets[1]);
  const result = await createPdf(sheets, noop);
  return pdfDocument(result, async (pdf) => {
    const info = [];
    for (let i = 0; i < sheets.length; i++) {
      const page = await pdf.getPage(i + 1);
      const viewport = page.getViewport({ scale: 1 });
      const text = await page.getTextContent();
      const operators = await page.getOperatorList();
      info.push({
        width: viewport.width,
        height: viewport.height,
        rotation: page.rotate,
        text: text.items.map(({ str }) => str).join(" "),
        paths: operators.fnArray.filter((fn) => fn === OPS.constructPath)
          .length,
        images: operators.fnArray.filter((fn) => fn === OPS.paintImageXObject)
          .length,
        ...(i < 2 ? await pixels(page, sheets[i]) : {}),
      });
    }
    const links = await (await pdf.getPage(1)).getAnnotations();
    const internal = links.find((link) => link.dest);
    return {
      count: pdf.numPages,
      info,
      url: links.find((link) => link.url)?.url,
      target: internal ? await pdf.getPageIndex(internal.dest[0]) : -1,
    };
  });
}

export async function largeFixture(bytes) {
  const sheet = (await readSheets(bytes))[2];
  sheet.json.objects = [
    new Rect({
      left: 5000,
      top: 3200,
      width: 3400,
      height: 1900,
      fill: "#e40020",
      strokeWidth: 0,
    }).toObject(),
  ];
  return pdfDocument(await createPdf([sheet], noop), async (pdf) => {
    const page = await pdf.getPage(1);
    const viewport = page.getViewport({ scale: 0.025 });
    const canvas = imageCanvas(
      Math.ceil(viewport.width),
      Math.ceil(viewport.height),
    );
    const context = canvas.getContext("2d");
    await page.render({ canvasContext: context, viewport }).promise;
    const inside = [...context.getImageData(160, 100, 1, 1).data];
    const outside = [...context.getImageData(110, 100, 1, 1).data];
    return { inside, outside };
  });
}

function oldSheet(sheet) {
  const { original, ...document } = sheet.document;
  return { ...sheet, document };
}

export async function mixedFixture(bytes) {
  const [source] = await readSheets(bytes);
  const free = blankPage(1);
  free.json.objects = [
    new Rect({
      left: 80,
      top: 100,
      width: 40,
      height: 35,
      fill: "#773300",
    }).toObject(),
  ];
  const old = normalizeProject(
    JSON.parse(
      JSON.stringify({
        version: 1,
        mode: "paper",
        name: "Legacy book",
        activePage: source.id,
        pages: [oldSheet(source)],
      }),
    ),
  ).pages[0];
  const vector = { ...source, id: crypto.randomUUID() };
  const result = await createPdf([old, vector, free], noop);
  return pdfDocument(result, async (pdf) => {
    const pages = [];
    for (let index = 1; index <= pdf.numPages; index++) {
      const page = await pdf.getPage(index);
      const viewport = page.getViewport({ scale: 1 });
      const content = await page.getTextContent();
      const operators = await page.getOperatorList();
      pages.push({
        width: viewport.width,
        height: viewport.height,
        text: content.items.map(({ str }) => str).join(" "),
        images: operators.fnArray.filter((fn) => fn === OPS.paintImageXObject)
          .length,
      });
    }
    return pages;
  });
}

export async function manyPages(bytes, compareRaster = false) {
  const sheets = await readSheets(bytes);
  sheets[0].json.objects = [
    new Path("M 90 155 Q 115 130 155 155 L 154 159 Q 115 138 90 158 Z", {
      fill: "#172133",
      strokeWidth: 0,
    }).toObject(),
  ];
  const vector = await createPdf(sheets, noop);
  if (compareRaster) {
    const raster = await createPdf(sheets.map(oldSheet), noop);
    return { vectorBytes: vector.byteLength, rasterBytes: raster.byteLength };
  }
  return pdfDocument(vector, async (pdf) => {
    const first = await (await pdf.getPage(1)).getTextContent();
    const last = await (await pdf.getPage(pdf.numPages)).getTextContent();
    return {
      count: pdf.numPages,
      first: first.items.map(({ str }) => str).join(" "),
      last: last.items.map(({ str }) => str).join(" "),
    };
  });
}

export async function highlightFixture(bytes) {
  const { PdfTextCache } = await import("../../src/pdfPageText");
  const { pdfHighlights } = await import("../../src/pdfHighlights");
  const sheets = (await readSheets(bytes)).slice(0, 2);
  const cache = new PdfTextCache();
  try {
    for (const sheet of sheets) {
      const text = await cache.get(sheet);
      const [line] = text.lines;
      sheet.json.objects = pdfHighlights(text, [line], 12, "#ffe14d").map(
        (mark) => mark.toObject(),
      );
    }
  } finally {
    cache.clear();
  }
  return pdfDocument(await createPdf(sheets, noop), async (pdf) => {
    const output = [];
    for (let index = 1; index <= pdf.numPages; index++) {
      const page = await pdf.getPage(index);
      const { fnArray, argsArray } = await page.getOperatorList();
      output.push({
        images: fnArray.filter((fn) => fn === OPS.paintImageXObject).length,
        paths: fnArray.filter((fn) => fn === OPS.constructPath).length,
        graphics: argsArray
          .filter((_, i) => fnArray[i] === OPS.setGState)
          .flat(2),
        text: (await page.getTextContent()).items[0].str,
        ...(await pixels(page, sheets[index - 1])),
      });
    }
    return output;
  });
}

export async function annotationPDFSummary(bytes) {
  return pdfDocument(Uint8Array.from(bytes), async (pdf) => {
    const pages = [];
    for (let index = 1; index <= pdf.numPages; index++) {
      const page = await pdf.getPage(index);
      const { fnArray } = await page.getOperatorList();
      pages.push({
        shapes: fnArray.filter((op) => op === OPS.constructPath).length,
        images: fnArray.filter((op) => op === OPS.paintImageXObject).length,
        text: (await page.getTextContent()).items
          .map(({ str }) => str)
          .join(" "),
        rotation: page.rotate,
        notes: (await page.getAnnotations())
          .filter(({ subtype }) => subtype === "Text")
          .map(({ contentsObj, rect }) => ({ text: contentsObj.str, rect })),
      });
    }
    return pages;
  });
}

export async function groupPdfPixels(bytes) {
  return pdfDocument(Uint8Array.from(bytes), async (pdf) => {
    const page = await pdf.getPage(1);
    const { fnArray } = await page.getOperatorList();
    const viewport = page.getViewport({ scale: 1 });
    const canvas = imageCanvas(viewport.width, viewport.height);
    const ctx = canvas.getContext("2d");
    await page.render({ canvasContext: ctx, viewport }).promise;
    return {
      images: fnArray.filter((fn) => fn === OPS.paintImageXObject).length,
      paths: fnArray.filter((fn) => fn === OPS.constructPath).length,
      ink: ctx.getImageData(172, 140, 1, 1).data[0],
      erased: ctx.getImageData(215, 140, 1, 1).data[0],
    };
  });
}

export function pdfFirstPageImage(bytes) {
  return pdfDocument(bytes, async (pdf) => {
    const page = await pdf.getPage(1);
    const viewport = page.getViewport({ scale: 0.5 });
    const canvas = imageCanvas(viewport.width, viewport.height);
    await page.render({ canvasContext: canvas.getContext("2d"), viewport })
      .promise;
    return canvas.toDataURL();
  });
}

// The words of the first page with their colours, and whether it holds a picture.
export async function pdfInk(bytes) {
  return pdfDocument(Uint8Array.from(bytes), async (pdf) => {
    const page = await pdf.getPage(1);
    const { fnArray, argsArray } = await page.getOperatorList();
    let fill;
    const ink = [];
    fnArray.forEach((operation, index) => {
      if (operation === OPS.setFillRGBColor)
        fill = [...argsArray[index]].map((value) => Math.round(value));
      if (operation === OPS.showText)
        ink.push([
          argsArray[index][0].map((g) => g.unicode ?? "").join(""),
          fill,
        ]);
    });
    return { ink, picture: fnArray.includes(OPS.paintImageXObject) };
  });
}
