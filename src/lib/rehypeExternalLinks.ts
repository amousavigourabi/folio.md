import type { Element, Root } from "hast";
import { visit } from "unist-util-visit";
import { h } from "./hast";

const isExternal = (href: unknown) =>
  typeof href === "string" && /^https?:\/\//.test(href);

/** Opens http(s) links in a new tab and announces that to screen readers. */
export default function rehypeExternalLinks() {
  return (tree: Root) => {
    visit(tree, "element", (node: Element) => {
      if (node.tagName !== "a" || !isExternal(node.properties.href)) return;
      node.properties.target = "_blank";
      node.properties.rel = ["noopener", "noreferrer"];
      node.children.push(
        h("span", { className: ["sr-only"] }, [
          { type: "text", value: " (opens in new tab)" },
        ]),
      );
    });
  };
}
