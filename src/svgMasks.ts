import { Group, type FabricObject } from "fabric";

const svgNamespace = "http://www.w3.org/2000/svg";

function svgElement(
  document: XMLDocument,
  name: string,
  attributes: Record<string, string | number>,
) {
  const node = document.createElementNS(svgNamespace, name);
  for (const [key, value] of Object.entries(attributes))
    node.setAttribute(key, String(value));
  return node;
}

function erasedObjects(objects: FabricObject[]): FabricObject[] {
  return objects.flatMap((object) => [
    ...(object.clipPath?.inverted ? [object] : []),
    ...(object instanceof Group ? erasedObjects(object.getObjects()) : []),
  ]);
}

function whiteMaskArea(object: FabricObject) {
  const stroke = object.strokeWidth + 12;
  if (object.clipPath?.absolutePositioned) {
    const { left, top, width, height } = object.getBoundingRect();
    return {
      x: left - stroke,
      y: top - stroke,
      width: width + 2 * stroke,
      height: height + 2 * stroke,
    };
  }
  return {
    x: -object.width / 2 - stroke,
    y: -object.height / 2 - stroke,
    width: object.width + 2 * stroke,
    height: object.height + 2 * stroke,
  };
}

export function setSvgMasks(document: XMLDocument, objects: FabricObject[]) {
  const defs = document.querySelector("defs")!;
  for (const object of erasedObjects(objects)) {
    const clip = object.clipPath!;
    if (!("clipPathId" in clip) || typeof clip.clipPathId !== "string")
      continue;
    const id = clip.clipPathId;
    const clipNode = document.getElementById(id);
    const group = clipNode?.parentElement?.closest(`[clip-path="url(#${id})"]`);
    if (!clipNode || !group) continue;
    const mask = svgElement(document, "mask", {
      id,
      maskContentUnits: "userSpaceOnUse",
      "mask-type": "luminance",
    });
    mask.append(
      svgElement(document, "rect", { ...whiteMaskArea(object), fill: "white" }),
    );
    const cutout = svgElement(document, "g", { fill: "black" });
    if ("softEraser" in clip && clip.softEraser) {
      const filterId = id + "_soft";
      const filter = svgElement(document, "filter", {
        id: filterId,
        x: "-100%",
        y: "-100%",
        width: "300%",
        height: "300%",
      });
      filter.append(
        svgElement(document, "feGaussianBlur", { stdDeviation: 1.4 }),
      );
      defs.append(filter);
      cutout.setAttribute("filter", `url(#${filterId})`);
    }
    cutout.append(...clipNode.childNodes);
    mask.append(cutout);
    clipNode.remove();
    defs.append(mask);
    group.removeAttribute("clip-path");
    group.setAttribute("mask", `url(#${id})`);
  }
}
