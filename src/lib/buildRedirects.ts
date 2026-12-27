import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseAlias, parseFrontmatter } from "./parseFrontmatter";
import { slugifyId } from "./slugify";

export function buildRedirects(dir: string): Record<string, string> {
  if (!existsSync(dir)) return {};
  const out: Record<string, string> = {};
  for (const rel of readdirSync(dir, { recursive: true, encoding: "utf8" })) {
    if (!rel.endsWith(".mdx")) continue;
    const full = path.join(dir, rel);
    let src: string;
    try {
      src = readFileSync(full, "utf8");
    } catch {
      continue; // directory named *.mdx, or unreadable
    }
    const fm = parseFrontmatter(src);
    const alias = fm && parseAlias(fm);
    if (!alias) continue;
    const slug = slugifyId(rel.replace(/\.[^.]+$/, ""));
    out[slug === "index" ? "/" : `/${slug}`] = alias;
  }
  return out;
}
