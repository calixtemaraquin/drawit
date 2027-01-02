// Runs in the page, through Vite: builds the book shown on the presentation
// page with the code of the app, from a PDF that goes through the detection.
import { Group, IText, Line, Path, Point } from "fabric";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { codeGroup } from "../src/codeObject";
import { openPdf } from "../src/documents";
import { equationObject } from "../src/equations";
import { exerciseSheet, exerciseStatements } from "../src/exerciseSheets";
import { findExercises } from "../src/pdfExercises";
import { blankPage } from "../src/project";
import {
  DEFAULT_CURVE,
  DEFAULT_FIGURE,
  figureGroup,
} from "../src/solidObjects";
import { strokePath } from "../src/strokes";
import { cellBox, fittedCellText } from "../src/tableCells";

export const INK = "#26324b";
export const RED = "#d64545";

async function problemSet({ file, exercises }) {
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.TimesRoman);
  const bold = await pdf.embedFont(StandardFonts.TimesRomanBold);
  const page = pdf.addPage([595, 842]);
  let y = 780;
  for (const { title, lines } of exercises) {
    page.drawText(title, { x: 56, y, size: 14, font: bold });
    y -= 25;
    lines.forEach((line, index) => {
      page.drawText(line, {
        x: index ? 70 : 56,
        y,
        size: 12,
        font: regular,
      });
      y -= 21;
    });
    y -= 30;
  }
  return new File([await pdf.save()], file);
}

export const at = (object, left, top) => object.set({ left, top });
const centred = (object, x, y) => {
  object.setPositionByOrigin(new Point(x, y), "center", "center");
  return object;
};

// What is left to do in an example book.
export const turn = (text, left, top, style) =>
  new IText(text, {
    left,
    top,
    fontSize: 26,
    fontFamily: "system-ui",
    fill: "#4264e8",
    ...style,
  });

// The highlighter, over the last `width` units of an equation.
export function highlighted(answer, width, size) {
  const right = answer.left + answer.getScaledWidth();
  const y = answer.top + answer.getScaledHeight() / 2;
  const points = [right - width, right].map((x) => ({ x, y, pressure: 0.5 }));
  return new Path(strokePath(points, size * 1.15, 0, true, true, true), {
    fill: "#ffd60a",
    strokeWidth: 0,
    opacity: 0.3,
  });
}

// A loop drawn with the pencil around an object: it does not close quite right.
function circled(object, from = 0) {
  const width = object.getScaledWidth() - from;
  const x = object.left + from + width / 2;
  const y = object.top + object.getScaledHeight() / 2;
  const points = Array.from({ length: 48 }, (_, index) => {
    const angle = -2.4 + (index / 47) * 6.75;
    const grow = 1 + index / 500;
    return {
      x: x + Math.cos(angle) * (width / 2 + 12) * grow,
      y: y + Math.sin(angle) * (object.getScaledHeight() / 2 + 20) * grow,
      pressure: 0.5,
    };
  });
  return new Path(strokePath(points, 4.5, 0.5, false, true), {
    fill: RED,
    strokeWidth: 0,
  });
}

export function table(rows, width, font) {
  const columns = rows[0].length;
  const grid = { x: 0, y: 0, width: width / columns, height: 52 };
  const height = rows.length * grid.height;
  const style = { stroke: INK, strokeWidth: 2, strokeLineCap: "round" };
  const lines = [
    ...Array.from({ length: rows.length + 1 }, (_, row) => [
      0,
      row * grid.height,
      width,
      row * grid.height,
    ]),
    ...Array.from({ length: columns + 1 }, (_, column) => [
      column * grid.width,
      0,
      column * grid.width,
      height,
    ]),
  ].map((ends) => new Line(ends, style));
  const cells = rows
    .flat()
    .map((text, index) =>
      fittedCellText(text, cellBox(grid, columns, index), INK, font),
    );
  const group = new Group([...lines, ...cells]);
  group.scale(1.3);
  group.set({
    label: `Table ${rows.length} × ${columns}`,
    tableRows: rows.length,
    tableColumns: columns,
  });
  return group;
}

// Where the answers go: beside the statement on a desk, below it on a phone.
const PLACES = {
  beside: {
    size: 42,
    first: [100, 560],
    second: [100, 680],
    figure: [1150, 310, 1.2],
    code: [850, 110],
    table: [100, 430, 480],
  },
  below: {
    size: 27,
    first: [95, 400],
    second: [95, 475],
    figure: [375, 740, 0.9],
    code: [95, 370],
    table: [95, 705, 400],
  },
};

async function answers(words, layout) {
  const place = PLACES[layout];
  const equation = (tex) => equationObject(tex, INK, place.size);

  const roots = at(
    await equation(`f(x) = (x-3)(x+1) = 0 \\iff ${words.roots}`),
    ...place.first,
  );
  const lowest = at(
    await equation("f'(x) = 2x - 2 = 0 \\iff x = 1, \\quad f(1) = -4"),
    ...place.second,
  );
  const width = async (tex) => (await equation(tex)).getScaledWidth();
  const curve = figureGroup(
    {
      ...DEFAULT_CURVE,
      formula: "x^2 - 2*x - 3",
      window: { xMin: -2, xMax: 4, yMin: -5, yMax: 5 },
    },
    INK,
  );
  const [x, y, scale] = place.figure;
  curve.scale(scale);
  centred(curve, x, y);

  const code = at(
    codeGroup({ language: "python", source: words.code }),
    ...place.code,
  );
  const [left, top, across] = place.table;
  const steps = at(table(words.steps, across, "system-ui"), left, top);

  const side = at(
    await equation("g = \\sqrt{3^2 + 4^2} = 5 \\text{ cm}"),
    ...place.first,
  );
  const volume = at(
    await equation(
      `V = \\frac{1}{3} \\pi \\times 3^2 \\times 4 = 12\\pi \\approx \\;\\; ${words.volume}`,
    ),
    ...place.second,
  );
  const result = await width(words.volume);
  const cone = figureGroup(
    { ...DEFAULT_FIGURE, shape: "cone", width: 6, depth: 6, height: 4 },
    INK,
  );
  cone.scale(scale * 1.3);
  centred(cone, x, y);

  return [
    [
      highlighted(roots, await width(words.roots), place.size),
      roots,
      highlighted(lowest, await width("f(1) = -4"), place.size),
      lowest,
      curve,
    ],
    [code, steps],
    [side, volume, cone, circled(volume, volume.getScaledWidth() - result)],
  ];
}

// A triangle whose corners lie 5 cm from the needle of the compass, which
// opens in the middle of the view, a little lower than that of the sheet. In
// the gallery, the circle is left to draw.
function construction({ construction: name, circle }, layout, number) {
  const below = layout === "below";
  const sheet = blankPage(number, below ? "portrait" : "landscape");
  const centre = below ? [400, 620] : [sheet.width / 2, sheet.height / 2 + 67];
  const cm = Math.max(sheet.width, sheet.height) / 29.7;
  const [a, b, c] = [205, 335, 110].map((degrees) => {
    const angle = (-degrees * Math.PI) / 180;
    return [
      centre[0] + 5 * cm * Math.cos(angle),
      centre[1] + 5 * cm * Math.sin(angle),
    ];
  });
  const path = (d, style) =>
    new Path(d, { fill: "", stroke: INK, strokeLineJoin: "round", ...style });
  const objects = [path(`M ${a} L ${b} L ${c} Z`, { strokeWidth: 3.5 })];
  if (below) {
    // From the middle of each side to the centre, and a little further.
    const bisectors = [
      [a, b],
      [b, c],
      [c, a],
    ].map(([from, to]) => {
      const middle = [0, 1].map((axis) => (from[axis] + to[axis]) / 2);
      const end = [0, 1].map(
        (axis) => centre[axis] + (centre[axis] - middle[axis]) * 0.35,
      );
      return `M ${middle} L ${end}`;
    });
    const name = (text, [x, y]) =>
      centred(
        new IText(text, { fontSize: 30, fontFamily: "system-ui", fill: INK }),
        x,
        y,
      );
    const beyond = (corner) =>
      [0, 1].map((axis) => centre[axis] + (corner[axis] - centre[axis]) * 1.12);
    objects.push(
      path(bisectors.join(" "), { strokeWidth: 2, strokeDashArray: [10, 7] }),
      name("A", beyond(a)),
      name("B", beyond(b)),
      name("C", beyond(c)),
      name("O", [centre[0] + 44, centre[1] - 9]),
      turn(circle, 60, 80),
    );
  }
  for (const object of objects) object.id = crypto.randomUUID();
  return {
    ...sheet,
    name,
    paper: "graph",
    json: { objects: objects.map((object) => object.toObject()) },
  };
}

export async function presentationBook(words, layout) {
  const pdf = await openPdf(await problemSet(words));
  try {
    const { exercises } = await findExercises(pdf.document);
    const statements = await exerciseStatements(pdf, exercises);
    const objects = await answers(words, layout);
    const pages = statements.map((statement, index) => {
      const sheet = exerciseSheet(statement, layout, index + 1, pdf.file.name);
      for (const object of objects[index]) object.id = crypto.randomUUID();
      sheet.json.objects.push(
        ...objects[index].map((object) => object.toObject()),
      );
      return sheet;
    });
    pages.push(construction(words, layout, pages.length + 1));
    return JSON.stringify({
      version: 1,
      mode: "paper",
      name: words.book,
      activePage: pages[0].id,
      pages,
      deletedPages: [],
      nextPageNumber: pages.length + 1,
    });
  } finally {
    await pdf.destroy();
  }
}
