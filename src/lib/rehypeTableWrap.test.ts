import type { Element, Root } from "hast";
import { describe, expect, it } from "vitest";
import { h } from "./hast";
import rehypeTableWrap from "./rehypeTableWrap";

describe("rehypeTableWrap", () => {
  it("wraps a table in .mdx-table-wrap exactly once", () => {
    const table = h("table", {});
    const tree: Root = { type: "root", children: [table] };
    rehypeTableWrap()(tree);
    const wrap = tree.children[0] as Element;
    expect(wrap.tagName).toBe("div");
    expect(wrap.properties.className).toEqual(["mdx-table-wrap"]);
    expect(wrap.children).toEqual([table]);
  });
});
