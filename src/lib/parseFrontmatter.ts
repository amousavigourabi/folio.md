const FRONTMATTER_RE = /^---\r?\n([\s\S]*?)\r?\n---/;

/** Returns the raw frontmatter block string, or null if none is found. */
export function parseFrontmatter(content: string): string | null {
  return FRONTMATTER_RE.exec(content)?.[1] ?? null;
}

/** Returns the `alias:` value from a raw frontmatter block, with surrounding quotes removed. */
export function parseAlias(frontmatter: string): string | null {
  const raw = /^alias:\s*(.+)$/m.exec(frontmatter)?.[1].trim();
  if (!raw) return null;
  const unquoted = raw.replace(/^(["'])(.*)\1$/, "$2");
  return unquoted || null;
}
