import { Group, loadSVGFromString, util, type FabricObject } from "fabric";

type Convert = (tex: string, display: boolean) => string;
let converter: Promise<Convert> | undefined;

// MathJax is large, so it loads the first time an equation is typed.
function loadConverter() {
  converter ??= (async () => {
    const [
      { mathjax },
      { TeX },
      { SVG },
      { liteAdaptor },
      { RegisterHTMLHandler },
      { AllPackages },
    ] = await Promise.all([
      import("mathjax-full/js/mathjax.js"),
      import("mathjax-full/js/input/tex.js"),
      import("mathjax-full/js/output/svg.js"),
      import("mathjax-full/js/adaptors/liteAdaptor.js"),
      import("mathjax-full/js/handlers/html.js"),
      import("mathjax-full/js/input/tex/AllPackages.js"),
    ]);
    const adaptor = liteAdaptor();
    RegisterHTMLHandler(adaptor);
    const document = mathjax.document("", {
      InputJax: new TeX({
        // Packages that load files or inject HTML attributes stay out.
        packages: AllPackages.filter(
          (name) => !["autoload", "require", "html"].includes(name),
        ),
        formatError: (_jax: unknown, error: Error) => {
          throw error;
        },
      }),
      // Each glyph becomes its own path, so the SVG needs no shared defs.
      OutputJax: new SVG({ fontCache: "none" }),
    });
    return (tex: string, display: boolean) =>
      adaptor.innerHTML(document.convert(tex, { display }));
  })().catch((error) => {
    converter = undefined;
    throw error;
  });
  return converter;
}

export type EquationSvg = { svg: string; width: number; height: number };

// Returns a standalone SVG of the formula, sized in MathJax units (1/1000 em).
export async function texToSvg(
  tex: string,
  color: string,
  display = true,
): Promise<EquationSvg> {
  const convert = await loadConverter();
  const markup = convert(tex, display);
  const viewBox = markup.match(/viewBox="([^"]+)"/)?.[1];
  const [, , width, height] = (viewBox ?? "").split(/\s+/).map(Number);
  if (!width || !height) throw new Error("Empty equation");
  const svg = markup
    .replace(/currentColor/g, color)
    .replace(/<a\b[^>]*>|<\/a>/g, "")
    .replace(/\swidth="[^"]*ex"/, ` width="${width}"`)
    .replace(/\sheight="[^"]*ex"/, ` height="${height}"`)
    .replace(/\sstyle="[^"]*"/, "")
    .replace(
      /^<svg\b(?![^>]*\bxmlns=)/,
      '<svg xmlns="http://www.w3.org/2000/svg"',
    );
  return { svg, width, height };
}

export function svgDataUrl(svg: string) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export const EQUATION_SIZES = { small: 28, medium: 40, large: 56 } as const;
export type EquationSize = keyof typeof EQUATION_SIZES;

// Builds a group of vector paths. One em of the formula measures `fontSize`
// sheet units, so equations sit next to text of the same size.
export async function equationObject(
  tex: string,
  color: string,
  fontSize: number,
): Promise<Group> {
  const { svg } = await texToSvg(tex, color);
  const { objects, options } = await loadSVGFromString(svg);
  const parts = objects.filter((object): object is FabricObject => !!object);
  if (!parts.length) throw new Error("Empty equation");
  const shape = util.groupSVGElements(parts, options);
  const group =
    shape instanceof Group
      ? shape
      : new Group([shape], { subTargetCheck: false });
  group.set({
    scaleX: (group.scaleX * fontSize) / 1000,
    scaleY: (group.scaleY * fontSize) / 1000,
    latex: tex,
    equationSize: fontSize,
    label: tex.length > 40 ? `${tex.slice(0, 39)}…` : tex,
  });
  return group;
}
