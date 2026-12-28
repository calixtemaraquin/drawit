import { IText, type FabricObject, type TextStyleDeclaration } from "fabric";

// "sheet:" or "book:", then the id of the target.
export type LinkTarget = `${"sheet" | "book"}:${string}`;
type LinkStyle = TextStyleDeclaration & { link?: LinkTarget };

// The letters carry the link: it follows them when the text is edited.
export function linkLetters(
  text: IText,
  link: LinkTarget,
  start: number,
  end: number,
) {
  const style: LinkStyle = { link, fill: "#4264e8", underline: true };
  text.setSelectionStyles(style, start, end);
  text.set("dirty", true);
}

// Each target of a text once, with the words that lead to it.
export function linksOf(object: FabricObject | null) {
  const links = new Map<LinkTarget, string>();
  if (!(object instanceof IText) || !object.styles) return links;
  const letters = object.graphemeSplit(object.text);
  let last: LinkTarget | undefined;
  const done = new Set<LinkTarget>();
  object
    .getSelectionStyles(0, letters.length)
    .forEach(({ link }: LinkStyle, index) => {
      if (last && link !== last) done.add(last);
      last = link;
      if (link && !done.has(link))
        links.set(link, (links.get(link) ?? "") + letters[index]);
    });
  return links;
}

export const onlyLinks = ({ styles }: Pick<IText, "styles">) =>
  Object.values(styles ?? {}).every((line) =>
    Object.values(line).every((style) => "link" in style),
  );
