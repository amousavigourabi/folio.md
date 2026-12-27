import type { Element, Root } from "hast";
import { visit } from "unist-util-visit";
import { h } from "./hast";

/** Wraps every table in a `.mdx-table-wrap` div that provides the border and horizontal scroll. */
export default function rehypeTableWrap() {
  return (tree: Root) => {
    visit(tree, "element", (node: Element, index, parent) => {
      if (node.tagName !== "table" || index === undefined || !parent) return;
      parent.children[index] = h("div", { className: ["mdx-table-wrap"] }, [
        node,
      ]);
      return "skip";
    });
  };
}
