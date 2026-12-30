import type { PDFDocument } from "pdf-lib";

type Glyph = { id: number; advanceWidth: number; codePoints: number[] };

// What pdf-lib asks of a font, read from the tables of a TrueType file: a font
// library would weigh more than all of pdf-lib.
export function readTrueType(bytes: Uint8Array) {
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u16 = (at: number) => data.getUint16(at);
  const i16 = (at: number) => data.getInt16(at);
  const tables: Record<string, number> = {};
  for (let i = 0; i < u16(4); i++) {
    const at = 12 + 16 * i;
    const tag = String.fromCharCode(...bytes.subarray(at, at + 4));
    tables[tag] = data.getUint32(at + 8);
  }
  const { cmap, head, hhea, hmtx, post } = tables;
  const os2 = tables["OS/2"];
  const measured = u16(hhea + 34);

  // The characters of the basic plane: platform 3, encoding 1, format 4.
  let map = 0;
  for (let i = 0; i < u16(cmap + 2); i++) {
    const at = cmap + 4 + 8 * i;
    const table = cmap + data.getUint32(at + 4);
    if (u16(at) === 3 && u16(at + 2) === 1 && u16(table) === 4) map = table;
  }
  if (!map) throw new Error("No character map");
  const glyphs = new Map<number, Glyph>();
  const size = u16(map + 6);
  for (let at = map + 14; at < map + 14 + size; at += 2) {
    const start = u16(at + size + 2);
    const delta = u16(at + 2 * size + 2);
    const offsetAt = at + 3 * size + 2;
    const offset = u16(offsetAt);
    for (let code = start; code <= u16(at) && code < 0xffff; code++) {
      const found = offset ? u16(offsetAt + offset + 2 * (code - start)) : code;
      const id = found && (found + delta) & 0xffff;
      if (!id) continue;
      glyphs.set(code, {
        id,
        advanceWidth: u16(hmtx + 4 * Math.min(id, measured - 1)),
        codePoints: [code],
      });
    }
  }

  const glyphForCodePoint = (code: number) => {
    const glyph = glyphs.get(code);
    if (!glyph) throw new Error(`No glyph for U+${code.toString(16)}`);
    return glyph;
  };
  return {
    postscriptName: "Luciole-Regular",
    unitsPerEm: u16(head + 18),
    ascent: i16(hhea + 4),
    descent: i16(hhea + 6),
    xHeight: i16(os2 + 86),
    capHeight: i16(os2 + 88),
    italicAngle: data.getInt32(post + 4) / 65536,
    bbox: {
      minX: i16(head + 36),
      minY: i16(head + 38),
      maxX: i16(head + 40),
      maxY: i16(head + 42),
    },
    post: { isFixedPitch: false },
    head: { macStyle: { italic: false } },
    "OS/2": { sFamilyClass: 0 },
    characterSet: [...glyphs.keys()].sort((a, b) => a - b),
    glyphForCodePoint,
    layout: (text: string) => ({
      glyphs: Array.from(text.normalize("NFC"), (letter) =>
        glyphForCodePoint(letter.codePointAt(0)!),
      ),
    }),
  };
}

export function embedTrueType(pdf: PDFDocument, bytes: ArrayBuffer) {
  pdf.registerFontkit({ create: readTrueType } as unknown as Parameters<
    PDFDocument["registerFontkit"]
  >[0]);
  return pdf.embedFont(bytes);
}
