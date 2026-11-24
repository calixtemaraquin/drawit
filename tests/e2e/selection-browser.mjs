import { Group, Path, Text, classRegistry } from "fabric";
import {
  createNote,
  createStamp,
  signatureObject,
} from "../../src/annotations";

export function clipboardFixture() {
  const Mask = classRegistry.getClass("Path");
  const clipPath = new Mask("M -5 -18 H 5 V 18 H -5 Z", {
    inverted: true,
    strokeWidth: 0,
  });
  clipPath.softEraser = true;
  const ink = new Path("M 150 170 H 245 V 200 H 150 Z", {
    id: "ink",
    fill: "#26324b",
    strokeWidth: 0,
    clipPath,
  });
  const table = new Group([new Text("Cell A1", { fontSize: 19 })], {
    id: "table",
    tableRows: 1,
    tableColumns: 1,
    label: "Table 1 × 1",
    left: 320,
    top: 178,
  });
  const note = createNote({ x: 180, y: 290 }, "Source note");
  note.id = "note";
  const stamp = createStamp({ x: 240, y: 290 }, "REVIEWED", "#ab243a");
  stamp.id = "stamp";
  const group = new Group([note, stamp], {
    id: "group",
    label: "Group",
    userGroup: true,
  });
  const signature = signatureObject(
    { x: 480, y: 285 },
    ["M 5 30 L 22 5 L 38 26 L 55 9 Z"],
    "#26324b",
  );
  signature.id = "signature";
  const objects = [ink, table, group, signature].map((object) =>
    object.toObject(),
  );
  return JSON.stringify({
    version: 1,
    name: "Clipboard source",
    mode: "paper",
    activePage: "source-sheet",
    pages: [
      {
        id: "source-sheet",
        name: "Source sheet",
        width: 1600,
        height: 1000,
        json: { objects },
      },
    ],
  });
}
