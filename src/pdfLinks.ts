import {
  PDFArray,
  PDFDict,
  PDFHexString,
  PDFName,
  PDFNull,
  PDFNumber,
  PDFRef,
  PDFString,
  type PDFDocument,
  type PDFObject,
  type PDFPage,
} from "pdf-lib";

const name = PDFName.of;

function findNamed(
  node: PDFDict,
  key: string,
  seen = new Set<PDFDict>(),
): PDFObject | undefined {
  if (seen.has(node)) return undefined;
  seen.add(node);
  const names = node.lookup(name("Names"));
  if (names instanceof PDFArray) {
    for (let i = 0; i + 1 < names.size(); i += 2) {
      const label = names.lookup(i);
      if (
        (label instanceof PDFString || label instanceof PDFHexString) &&
        label.decodeText() === key
      )
        return names.lookup(i + 1);
    }
  }
  const kids = node.lookup(name("Kids"));
  if (kids instanceof PDFArray)
    for (let i = 0; i < kids.size(); i++) {
      const child = kids.lookup(i);
      if (child instanceof PDFDict) {
        const result = findNamed(child, key, seen);
        if (result) return result;
      }
    }
}

function destination(source: PDFDocument, entry: PDFObject | undefined) {
  let value = source.context.lookup(entry);
  if (
    value instanceof PDFName ||
    value instanceof PDFString ||
    value instanceof PDFHexString
  ) {
    const key = value.decodeText();
    const dictionary = source.catalog.lookup(name("Dests"));
    const names = source.catalog.lookup(name("Names"));
    const tree =
      names instanceof PDFDict ? names.lookup(name("Dests")) : undefined;
    value =
      (dictionary instanceof PDFDict
        ? dictionary.lookup(name(key))
        : undefined) ??
      (tree instanceof PDFDict ? findNamed(tree, key) : undefined);
  }
  if (value instanceof PDFDict) value = value.lookup(name("D"));
  return value instanceof PDFArray ? value : undefined;
}

export function restorePDFLinks(
  source: PDFDocument,
  original: PDFPage,
  copy: PDFPage,
  references: ReadonlyMap<string, PDFRef>,
) {
  const oldAnnots = original.node.lookup(name("Annots"));
  const newAnnots = copy.node.lookup(name("Annots"));
  if (!(oldAnnots instanceof PDFArray) || !(newAnnots instanceof PDFArray))
    return;
  for (let i = 0; i < oldAnnots.size(); i++) {
    const oldLink = oldAnnots.lookup(i);
    const newLink = newAnnots.lookup(i);
    if (
      !(oldLink instanceof PDFDict) ||
      !(newLink instanceof PDFDict) ||
      oldLink.get(name("Subtype")) !== name("Link")
    )
      continue;
    if (newLink.has(name("P"))) newLink.set(name("P"), copy.ref);
    const action = oldLink.lookup(name("A"));
    const goTo =
      action instanceof PDFDict && action.get(name("S")) === name("GoTo");
    const raw = goTo ? action.get(name("D")) : oldLink.get(name("Dest"));
    if (!raw) continue;
    const target = destination(source, raw);
    const first = target?.get(0);
    const ref =
      first instanceof PDFNumber
        ? source.getPages()[first.asNumber()]?.ref
        : first instanceof PDFRef
          ? first
          : undefined;
    const mapped = ref ? references.get(ref.toString()) : undefined;
    if (!mapped || !target) {
      if (goTo) newLink.delete(name("A"));
      else newLink.delete(name("Dest"));
      continue;
    }
    const next = PDFArray.withContext(copy.doc.context);
    next.push(mapped);
    for (let j = 1; j < target.size(); j++)
      next.push(target.lookup(j) ?? PDFNull);
    const newAction = newLink.lookup(name("A"));
    if (goTo && newAction instanceof PDFDict) newAction.set(name("D"), next);
    else newLink.set(name("Dest"), next);
  }
}
