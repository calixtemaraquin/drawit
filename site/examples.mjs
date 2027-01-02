// Runs in the page, through Vite: builds the books the presentation page opens
// in Drawit, in the language of the browser. Their sheets are portrait, with
// what matters in the 750 units a phone shows.
import { IText, Path, Point } from "fabric";
import { createCheck, createMask, showTapPart } from "../src/annotations";
import { equationObject } from "../src/equations";
import { language } from "../src/i18n";
import { exportSheetImage } from "../src/imageExport";
import { blankPage } from "../src/project";
import { DEFAULT_CURVE, figureGroup } from "../src/solidObjects";
import { linkLetters } from "../src/textLinks";
import {
  at,
  highlighted,
  INK,
  presentationBook,
  RED,
  table,
  turn,
} from "./book.mjs";

const WORDS = {
  fr: {
    lab: {
      book: "🔌 TP, loi d’Ohm",
      resistor: "Conducteur ohmique",
      title: "TP : la loi d’Ohm",
      aim: "On relève la tension U aux bornes d’un conducteur\nohmique et le courant I qui le traverse.",
      reading:
        "Les points sont alignés avec l’origine : U = R × I.\nLe dernier point donne la résistance.",
      resistance: "R = \\frac{5{,}0 \\text{ V}}{0{,}107 \\text{ A}} \\approx",
      lamp: "Lampe",
      lampTitle: "À vous : et avec une lampe ?",
      lampAim:
        "Placez ces six points, puis comparez-les à la droite\ndu conducteur ohmique.",
      lampQuestion: "La lampe suit-elle la loi d’Ohm ?",
      lampAnswer:
        "Non : ses points ne sont pas alignés. Plus elle\nchauffe, plus sa résistance augmente.",
    },
    history: {
      book: "📜 Révolution française",
      dates: "Les dates",
      title: "La Révolution française",
      help: "Prenez l’outil Sélection, touchez un cache :\nla date apparaît. Cochez ce que vous savez.",
      events: [
        ["Ouverture des États généraux", "5 mai 1789"],
        ["Prise de la Bastille", "14 juil. 1789"],
        ["Abolition des privilèges", "4 août 1789"],
        ["Prise des Tuileries", "10 août 1792"],
        ["Abolition de la royauté", "21 sept. 1792"],
        ["Exécution de Louis XVI", "21 janv. 1793"],
        ["Coup d’État de Bonaparte", "9 nov. 1799"],
      ],
      next: "Ensuite : les mots à connaître",
      words: "Les mots à connaître",
      definitions: [
        ["Tiers état", "Ceux qui ne sont ni nobles, ni du clergé."],
        ["Privilège", "Un droit réservé à une partie des gens."],
        ["Suffrage censitaire", "Seuls votent ceux qui paient assez d’impôts."],
        ["Monarchie constitutionnelle", "Une loi limite le pouvoir du roi."],
      ],
      back: "Retour aux dates",
    },
  },
  en: {
    lab: {
      book: "🔌 Lab, Ohm’s law",
      resistor: "Resistor",
      title: "Lab: Ohm’s law",
      aim: "We measure the voltage U across a resistor and\nthe current I that flows through it.",
      reading:
        "The points line up with the origin: U = R × I.\nThe last point gives the resistance.",
      resistance: "R = \\frac{5.0 \\text{ V}}{0.107 \\text{ A}} \\approx",
      lamp: "Lamp",
      lampTitle: "Your turn: what about a lamp?",
      lampAim:
        "Plot these six points, then compare them with the\nline of the resistor.",
      lampQuestion: "Does the lamp follow Ohm’s law?",
      lampAnswer:
        "No: its points do not line up. The hotter it gets,\nthe higher its resistance.",
    },
    history: {
      book: "📜 French Revolution",
      dates: "Dates",
      title: "The French Revolution",
      help: "Take the Select tool and tap a cover: the date\nappears. Tick what you know.",
      events: [
        ["The Estates General open", "5 May 1789"],
        ["Storming of the Bastille", "14 July 1789"],
        ["Privileges are abolished", "4 Aug. 1789"],
        ["Storming of the Tuileries", "10 Aug. 1792"],
        ["The monarchy is abolished", "21 Sept. 1792"],
        ["Execution of Louis XVI", "21 Jan. 1793"],
        ["Bonaparte seizes power", "9 Nov. 1799"],
      ],
      next: "Next: words to know",
      words: "Words to know",
      definitions: [
        ["Third Estate", "Those who are neither nobles nor clergy."],
        ["Privilege", "A right kept for some of the people."],
        ["Property qualification", "Only those who pay enough tax can vote."],
        ["Constitutional monarchy", "A law limits the power of the king."],
      ],
      back: "Back to the dates",
    },
  },
}[language];

const text = (value, left, top, fontSize, style) =>
  new IText(value, {
    left,
    top,
    fontSize,
    fontFamily: "system-ui",
    fill: INK,
    ...style,
  });

function sheet(number, name, paper, objects) {
  for (const object of objects) object.id = crypto.randomUUID();
  return {
    ...blankPage(number, "portrait"),
    name,
    paper,
    json: { objects: objects.map((object) => object.toObject()) },
  };
}

const book = (name, pages) => ({
  version: 1,
  mode: "paper",
  name,
  activePage: pages[0].id,
  pages,
  deletedPages: [],
  nextPageNumber: pages.length + 1,
});

const VOLTS = [0, 1, 2, 3, 4, 5];
const RESISTOR = [0, 21, 43, 63, 86, 107];
const LAMP = [0, 40, 62, 78, 92, 104];

// Graph paper has a strong line every centimetre: the table and the axes lie
// on them.
const CM = 1600 / 29.7;

function readings(milliamps) {
  const rows = [
    ["U (V)", ...VOLTS],
    ["I (mA)", ...milliamps],
  ].map((row) => row.map(String));
  const width = 12.5 * CM;
  const object = table(rows, width / 1.3, "system-ui");
  object.scaleY = (2.5 * CM) / object.height;
  return at(object, CM, 4 * CM);
}

// The line of the resistor, 1 cm for 10 mA and 1.5 cm for 1 V, with what
// places a point on its axes.
function graph() {
  const slope = 0.0468;
  const window = { xMin: 0, xMax: 110, yMin: 0, yMax: 7.7 / 1.5 };
  const figure = figureGroup(
    { ...DEFAULT_CURVE, formula: `${slope}x`, window },
    INK,
  );
  const line = figure
    .getObjects()
    .find((part) => part instanceof Path && part.strokeWidth === 2.5);
  const [, x, y] = line.path[0];
  // Ten units of the figure, 40 on the sheet, for the 11 cm of the axis.
  const unit = 400 / window.xMax;
  const place = (milliamps, volts) =>
    new Point(x + milliamps * unit, y - (volts * 280) / window.yMax)
      .subtract(line.pathOffset)
      .transform(line.calcTransformMatrix());
  figure.scale((11 * CM) / 400);
  const origin = place(0, 0);
  at(figure, figure.left + 2 * CM - origin.x, figure.top + 16 * CM - origin.y);
  figure.setCoords();
  const end = place(window.xMax, 0);
  const high = place(0, window.yMax);
  return {
    place,
    objects: [
      figure,
      text("U (V)", high.x + 20, high.y - 34, 22),
      text("I (mA)", end.x - 42, end.y - 44, 22),
    ],
  };
}

async function lab(words) {
  const first = graph();
  const crosses = RESISTOR.map((milliamps, index) => {
    const { x, y } = first.place(milliamps, VOLTS[index]);
    return new Path(
      `M ${x - 8} ${y} L ${x + 8} ${y} M ${x} ${y - 8} L ${x} ${y + 8}`,
      { fill: "", stroke: RED, strokeWidth: 3.5, strokeLineCap: "round" },
    );
  });
  const [resistance, result] = await Promise.all(
    [`${words.resistance} 47\\ \\Omega`, "47\\ \\Omega"].map((tex) =>
      equationObject(tex, INK, 40),
    ),
  );
  at(resistance, 60, 1010);
  const second = graph();
  const answer = text(words.lampAnswer, 72, 980, 26);
  return book(words.book, [
    sheet(1, words.resistor, "graph", [
      text(words.title, 60, 50, 46, { fontWeight: "bold" }),
      text(words.aim, 60, 122, 26),
      readings(RESISTOR),
      ...first.objects,
      ...crosses,
      text(words.reading, 60, 905, 26),
      highlighted(resistance, result.getScaledWidth(), 40),
      resistance,
    ]),
    sheet(2, words.lamp, "graph", [
      turn(words.lampTitle, 60, 60),
      text(words.lampAim, 60, 122, 26),
      readings(LAMP),
      ...second.objects,
      text(words.lampQuestion, 60, 915, 26, { fontWeight: "bold" }),
      answer,
      createMask({ x: 60, y: 968 }, { x: 730, y: 1058 }),
    ]),
  ]);
}

// The strong lines of Seyès paper, 8 mm apart, and what sits on them.
const ROW = (8 * 1600) / 297;
const MARGIN = 4 * ROW + 16;
const onLine = (value, left, line, size, style) =>
  text(value, left, line * ROW - size * 0.88, size, style);

function linked(value, target, line) {
  const link = onLine(value, MARGIN, line, 28);
  linkLetters(link, `sheet:${target}`, 0, value.length);
  return link;
}

function history(words) {
  const known = (line, ticked) =>
    createCheck({ x: 3 * ROW - 2, y: line * ROW - 24 }, INK, false, ticked);
  const dates = words.events.flatMap(([event, date], index) => {
    const line = 8 + index * 2;
    const cover = createMask(
      { x: 574, y: line * ROW - 31 },
      { x: 734, y: line * ROW + 9 },
    );
    // The first date shows how it works.
    showTapPart(cover, index > 0);
    return [
      known(line, index === 0),
      onLine(event, MARGIN, line, 26),
      onLine(date, 586, line, 22, { fill: RED }),
      cover,
    ];
  });
  const definitions = words.definitions.flatMap(([word, meaning], index) => {
    const line = 6 + index * 3;
    return [
      known(line, false),
      onLine(word, MARGIN, line, 28, { fontWeight: "bold" }),
      onLine(meaning, MARGIN + 10, line + 1, 24),
      createMask(
        { x: MARGIN, y: (line + 1) * ROW - 30 },
        { x: 734, y: (line + 1) * ROW + 10 },
      ),
    ];
  });
  const pages = [
    sheet(1, words.dates, "seyes", [
      onLine(words.title, MARGIN, 3, 46, { fontWeight: "bold" }),
      turn(words.help, MARGIN, 4 * ROW - 23, {
        // One line of the paper for each line of text.
        lineHeight: ROW / (26 * 1.13),
      }),
      ...dates,
    ]),
    sheet(2, words.words, "seyes", [
      onLine(words.words, MARGIN, 3, 46, { fontWeight: "bold" }),
      ...definitions,
    ]),
  ];
  const link = (page, value, target, line) => {
    const object = linked(value, target.id, line);
    object.id = crypto.randomUUID();
    page.json.objects.push(object.toObject());
  };
  link(pages[0], words.next, pages[1], 23);
  link(pages[1], words.back, pages[0], 19);
  return book(words.book, pages);
}

// The top left of a sheet, as a phone shows it.
async function sheetPicture(page) {
  const png = await exportSheetImage(page, "png", { scale: 1, margin: 0 });
  const image = await createImageBitmap(png);
  const canvas = document.createElement("canvas");
  canvas.width = 800;
  canvas.height = 1000;
  const scale = image.width / page.width;
  canvas
    .getContext("2d")
    .drawImage(image, 0, 0, 800 * scale, 1000 * scale, 0, 0, 800, 1000);
  return canvas.toDataURL("image/png").split(",")[1];
}

export async function exampleBooks(problemSet) {
  const books = [
    ["maths", JSON.parse(await presentationBook(problemSet, "below"))],
    ["physics", await lab(WORDS.lab)],
    ["history", history(WORDS.history)],
  ];
  return Promise.all(
    books.map(async ([name, book]) => ({
      name: `${name}-${language}`,
      // Without the time, which would change at each run.
      book: JSON.stringify(book, (key, value) =>
        key === "updatedAt" ? undefined : value,
      ),
      picture: await sheetPicture(book.pages[0]),
    })),
  );
}
