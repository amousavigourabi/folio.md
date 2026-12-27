import { defineFolioConfig } from "@root/folio.config";
import { describe, expect, it } from "vitest";
import { articleSchema, breadcrumbSchema, websiteSchema } from "./schema";

const base = {
  name: "Test Site",
  description: "A test site.",
  siteUrl: "https://example.com",
};

describe("defineFolioConfig", () => {
  it("fills every default for a minimal config", () => {
    expect(defineFolioConfig(base)).toEqual({
      ...base,
      contentDir: "./docs",
      lang: "en",
      pagination: true,
      light: {
        enabled: true,
        gradient: { from: "#c7d2fe", to: "#ddd6fe" },
      },
      dark: {
        enabled: false,
        gradient: { from: "#020617", to: "#1e1b4b" },
      },
      vale: { minErrorLevel: "error" },
    });
  });

  it("fills only the missing half of a partial gradient", () => {
    const c = defineFolioConfig({
      ...base,
      dark: { enabled: true, gradient: { from: "#000" } },
    });
    expect(c.dark).toEqual({
      enabled: true,
      gradient: { from: "#000", to: "#1e1b4b" },
    });
    expect(c.light.enabled).toBe(true);
  });

  it("keeps vale defaults when only accept is given", () => {
    expect(
      defineFolioConfig({ ...base, vale: { accept: ["x"] } }).vale,
    ).toEqual({ minErrorLevel: "error", accept: ["x"] });
  });

  it("normalises seo.locale underscores to hyphens", () => {
    expect(
      defineFolioConfig({ ...base, seo: { locale: "en_GB" } }).seo?.locale,
    ).toBe("en-GB");
  });

  it.each([
    ["https://example.com/", "https://example.com"],
    ["https://example.com/docs/", "https://example.com/docs"],
    ["https://example.com", "https://example.com"],
  ])("normalises siteUrl %s to %s", (input, expected) => {
    expect(defineFolioConfig({ ...base, siteUrl: input }).siteUrl).toBe(
      expected,
    );
  });

  // Overrides are deliberately arbitrary: they include values the config type forbids.
  it.each<[string, Record<string, unknown>, string]>([
    ["siteUrl", { siteUrl: "ftp://example.com" }, "siteUrl"],
    ["siteUrl", { siteUrl: "not a url" }, "siteUrl"],
    ["name", { name: "" }, "name"],
    ["accentHue", { accentHue: 361 }, "accentHue"],
    ["vale level", { vale: { minErrorLevel: "fatal" } }, "vale"],
  ])("rejects invalid %s", (_label, override, path) => {
    expect(() => defineFolioConfig(Object.assign({}, base, override))).toThrow(
      new RegExp(`Invalid folio.config.ts:[\\s\\S]*${path}`),
    );
  });
});

const minConfig = defineFolioConfig({
  name: "Test Site",
  description: "A test site.",
  contentDir: "./docs",
  lang: "en",
  siteUrl: "https://example.com",
  light: { enabled: true, gradient: { from: "#fff", to: "#eee" } },
  dark: { enabled: false, gradient: { from: "#000", to: "#111" } },
  vale: { minErrorLevel: "error" },
  pagination: true,
});

describe("websiteSchema", () => {
  it("includes url from siteUrl", () => {
    const s = websiteSchema(minConfig);
    expect(s.url).toBe("https://example.com");
  });
});

describe("articleSchema", () => {
  it("omits all optional fields when not provided, includes publisher url", () => {
    const s = articleSchema({
      title: "Hello",
      siteName: "Test Site",
      siteUrl: "https://example.com",
    });
    expect("description" in s).toBe(false);
    expect("datePublished" in s).toBe(false);
    expect("dateModified" in s).toBe(false);
    expect("author" in s).toBe(false);
    expect("image" in s).toBe(false);
    expect((s.publisher as { url: string }).url).toBe("https://example.com");
  });

  it("emits datePublished and dateModified as ISO strings", () => {
    const created = new Date("2024-01-01T00:00:00Z");
    const modified = new Date("2025-06-01T00:00:00Z");
    const s = articleSchema({
      title: "T",
      siteName: "S",
      siteUrl: "https://example.com",
      datePublished: created,
      lastEdited: modified,
    });
    expect(s.datePublished).toBe("2024-01-01T00:00:00.000Z");
    expect(s.dateModified).toBe("2025-06-01T00:00:00.000Z");
  });

  it("emits author as Person node", () => {
    const s = articleSchema({
      title: "T",
      siteName: "S",
      siteUrl: "https://example.com",
      author: "Alice",
    });
    expect(s.author).toEqual({ "@type": "Person", name: "Alice" });
  });
});

describe("breadcrumbSchema", () => {
  it("maps crumbs to ListItem entries with correct positions", () => {
    const s = breadcrumbSchema(
      [{ label: "Guide", href: "/guide" }, { label: "Setup" }],
      "https://example.com",
    );
    expect(s["@type"]).toBe("BreadcrumbList");
    expect(s.itemListElement).toHaveLength(2);
    expect(s.itemListElement[0]).toMatchObject({
      position: 1,
      name: "Guide",
      item: "https://example.com/guide",
    });
    expect(s.itemListElement[1]).toMatchObject({ position: 2, name: "Setup" });
  });

  it("omits item for crumbs without href", () => {
    const s = breadcrumbSchema([{ label: "Leaf" }], "https://example.com");
    expect("item" in s.itemListElement[0]).toBe(false);
  });

  it("does not double-slash when siteUrl has trailing slash", () => {
    const s = breadcrumbSchema(
      [{ label: "Page", href: "/page" }],
      "https://example.com/",
    );
    expect(s.itemListElement[0].item).toBe("https://example.com/page");
  });

  it("handles three-level breadcrumbs from nested sections with no sub-section index", () => {
    // guide/sub/page where guide/sub has no index → sub crumb has no href
    const s = breadcrumbSchema(
      [
        { label: "Guide", href: "/guide" },
        { label: "Sub" },
        { label: "Deep Page" },
      ],
      "https://example.com",
    );
    expect(s.itemListElement).toHaveLength(3);
    expect(s.itemListElement[0]).toMatchObject({
      position: 1,
      name: "Guide",
      item: "https://example.com/guide",
    });
    expect(s.itemListElement[1]).toMatchObject({ position: 2, name: "Sub" });
    expect("item" in s.itemListElement[1]).toBe(false);
    expect(s.itemListElement[2]).toMatchObject({
      position: 3,
      name: "Deep Page",
    });
    expect("item" in s.itemListElement[2]).toBe(false);
  });

  it("handles three-level breadcrumbs from nested sections with sub-section index", () => {
    // guide/sub/page where guide/sub/index exists → sub crumb has href
    const s = breadcrumbSchema(
      [
        { label: "Guide", href: "/guide" },
        { label: "Sub", href: "/guide/sub" },
        { label: "Deep Page" },
      ],
      "https://example.com",
    );
    expect(s.itemListElement).toHaveLength(3);
    expect(s.itemListElement[0]).toMatchObject({
      position: 1,
      name: "Guide",
      item: "https://example.com/guide",
    });
    expect(s.itemListElement[1]).toMatchObject({
      position: 2,
      name: "Sub",
      item: "https://example.com/guide/sub",
    });
    expect(s.itemListElement[2]).toMatchObject({
      position: 3,
      name: "Deep Page",
    });
  });
});
