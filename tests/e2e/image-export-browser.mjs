import { Group, Line, Path, Rect, Text } from "fabric";
import { blankPage } from "../../src/project";
import { createLine, createStamp } from "../../src/annotations";
import { renderPage } from "../../src/documents";

export function exportFixture() {
  const page = blankPage(1, "a4");
  const ink = "#26324b";
  const block = new Rect({
    left: 120,
    top: 120,
    width: 140,
    height: 32,
    fill: "#20657c",
    strokeWidth: 0,
  });
  const erased = new Path("M -10 -45 H 10 V 45 H -10 Z", {
    inverted: true,
    fill: "#000",
    strokeWidth: 0,
  });
  block.clipPath = erased;
  const table = new Group([
    new Rect({
      left: 80,
      top: 160,
      width: 240,
      height: 65,
      fill: "transparent",
      stroke: ink,
      strokeWidth: 2,
    }),
    new Line([200, 160, 200, 225], { stroke: ink, strokeWidth: 2 }),
    new Text("Cell A1", {
      left: 90,
      top: 176,
      fontSize: 18,
      fontFamily: "Arial",
      fill: ink,
    }),
  ]);
  table.label = "Table 1 × 2";
  const objects = [
    new Path("M 40 32 Q 80 44 130 25 L 132 31 Q 80 52 40 37 Z", {
      fill: ink,
      strokeWidth: 0,
    }),
    createLine("arrow", { x: 65, y: 71 }, { x: 157, y: 94 }, false, {
      heads: "arrow",
      style: "dashed",
      width: 4,
      color: "#7e3c20",
    }),
    createStamp({ x: 275, y: 63 }, "REVIEWED", "#7e3c20"),
    new Text("Vector text & symbols", {
      left: 161,
      top: 28,
      fill: ink,
      fontSize: 20,
      fontFamily: "Arial",
    }),
    new Group([block]),
    table,
  ].map((object) => object.toObject());
  objects[4].objects[0].clipPath.softEraser = true;
  page.json = { objects };
  page.guides = [
    { axis: "x", value: 220 },
    { axis: "y", value: 240 },
  ];
  return {
    version: 1,
    mode: "paper",
    name: "Vector sample",
    pages: [page],
    activePage: page.id,
    deletedPages: [],
    nextPageNumber: 2,
  };
}

async function decode(bytes, type) {
  const url = URL.createObjectURL(new Blob([Uint8Array.from(bytes)], { type }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function canvasAt(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext("2d", { willReadFrequently: true });
}

export async function inspectPng(bytes, points) {
  const image = await decode(bytes, "image/png");
  const { width, height } = image;
  const ctx = canvasAt(width, height);
  ctx.drawImage(image, 0, 0);
  const pixels = points.map(([x, y]) => [...ctx.getImageData(x, y, 1, 1).data]);
  ctx.canvas.width = 0;
  return { width, height, pixels };
}

export function inspectSvg(svg) {
  const parsed = new DOMParser().parseFromString(svg, "image/svg+xml");
  const root = parsed.documentElement;
  return {
    root: root.localName,
    viewBox: root.getAttribute("viewBox"),
    paths: parsed.querySelectorAll("path").length,
    lines: parsed.querySelectorAll("line").length,
    masks: parsed.querySelectorAll("mask").length,
    blurs: parsed.querySelectorAll("feGaussianBlur").length,
    text: [...parsed.querySelectorAll("text")].map((node) =>
      node.textContent.trim(),
    ),
    source: parsed
      .querySelector("image")
      ?.getAttributeNS("http://www.w3.org/1999/xlink", "href"),
  };
}

export async function compareSvg(bytes, sheet) {
  const actual = canvasAt(sheet.width, sheet.height);
  const original = canvasAt(sheet.width, sheet.height);
  const image = await decode(bytes, "image/svg+xml");
  actual.drawImage(image, 0, 0);
  const baseline = await renderPage(sheet);
  original.drawImage(baseline, 0, 0, sheet.width, sheet.height);
  const a = actual.getImageData(0, 0, 535, 260).data;
  const b = original.getImageData(0, 0, 535, 260).data;
  let different = 0;
  for (let i = 0; i < a.length; i += 4) {
    if (
      Math.max(
        Math.abs(a[i] - b[i]),
        Math.abs(a[i + 1] - b[i + 1]),
        Math.abs(a[i + 2] - b[i + 2]),
        Math.abs(a[i + 3] - b[i + 3]),
      ) > 36
    )
      different++;
  }
  const pixel = (x, y) => [...actual.getImageData(x, y, 1, 1).data];
  return {
    mismatch: different / (a.length / 4),
    erased: pixel(190, 130),
    filled: pixel(150, 130),
    guide: pixel(220, 16),
    grid: pixel(24, 24),
  };
}
