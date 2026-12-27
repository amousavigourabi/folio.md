import type { Element, ElementContent, Properties } from "hast";

export function h(
  tagName: string,
  properties: Properties,
  children: ElementContent[] = [],
): Element {
  return { type: "element", tagName, properties, children };
}

/** A 24x24-viewBox stroke icon (lucide style), rendered at `size` px. */
export function svgIcon(size: number, children: ElementContent[]): Element {
  return h(
    "svg",
    {
      xmlns: "http://www.w3.org/2000/svg",
      width: String(size),
      height: String(size),
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: "2",
      strokeLinecap: "round",
      strokeLinejoin: "round",
      ariaHidden: "true",
    },
    children,
  );
}
