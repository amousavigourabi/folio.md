import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildRedirects } from "./buildRedirects";

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "folio-redirects-"));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

function write(rel: string, content: string) {
  const full = path.join(dir, rel);
  mkdirSync(path.dirname(full), { recursive: true });
  writeFileSync(full, content);
}
const page = (alias?: string) =>
  `---\ntitle: T\n${alias === undefined ? "" : `alias: ${alias}\n`}---\n`;

describe("buildRedirects", () => {
  it("returns {} for a missing directory", () => {
    expect(buildRedirects(path.join(dir, "nope"))).toEqual({});
  });

  it("maps a page with an alias", () => {
    write("old.mdx", page("/new"));
    expect(buildRedirects(dir)).toEqual({ "/old": "/new" });
  });

  it("maps index to /", () => {
    write("index.mdx", page("/home"));
    expect(buildRedirects(dir)).toEqual({ "/": "/home" });
  });

  it("handles nested directories", () => {
    write("guide/deep/old.mdx", page("/guide/new"));
    expect(buildRedirects(dir)).toEqual({ "/guide/deep/old": "/guide/new" });
  });

  it("skips pages without an alias or frontmatter", () => {
    write("a.mdx", page());
    write("b.mdx", "# no frontmatter\n");
    expect(buildRedirects(dir)).toEqual({});
  });

  it("ignores non-mdx files", () => {
    write("a.md", page("/x"));
    write("b.txt", page("/y"));
    expect(buildRedirects(dir)).toEqual({});
  });

  it("strips double and single quotes from aliases", () => {
    write("a.mdx", page('"/dq"'));
    write("b.mdx", page("'/sq'"));
    write("c.mdx", page("/plain"));
    expect(buildRedirects(dir)).toEqual({
      "/a": "/dq",
      "/b": "/sq",
      "/c": "/plain",
    });
  });

  it("does not strip mismatched quotes", () => {
    write("a.mdx", page(`"/odd'`));
    expect(buildRedirects(dir)).toEqual({ "/a": `"/odd'` });
  });
});
