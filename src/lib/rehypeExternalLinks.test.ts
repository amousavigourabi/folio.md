import type { Element, Root } from "hast";
import { describe, expect, it } from "vitest";
import { h } from "./hast";
import rehypeExternalLinks from "./rehypeExternalLinks";

const run = (href: string) => {
  const a = h("a", { href }, [{ type: "text", value: "x" }]);
  const tree: Root = { type: "root", children: [a] };
  rehypeExternalLinks()(tree);
  return a;
};

describe("rehypeExternalLinks", () => {
  it("marks http(s) links as new-tab with sr-only hint", () => {
    const a = run("https://example.com");
    expect(a.properties.target).toBe("_blank");
    expect(a.properties.rel).toEqual(["noopener", "noreferrer"]);
    const hint = a.children[1] as Element;
    expect(hint.properties.className).toEqual(["sr-only"]);
  });

  it("leaves internal and anchor links alone", () => {
    for (const href of ["/guide", "#section", "mailto:a@b.c"]) {
      const a = run(href);
      expect(a.properties.target).toBeUndefined();
      expect(a.children).toHaveLength(1);
    }
  });
});
