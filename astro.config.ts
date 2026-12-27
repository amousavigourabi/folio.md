import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { unified } from "@astrojs/markdown-remark";
import mdx from "@astrojs/mdx";
import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";
import rehypeAutolinkHeadings from "rehype-autolink-headings";
import rehypePrettyCode from "rehype-pretty-code";
import remarkDirective from "remark-directive";
import folioConfig from "./folio.config";
import { buildRedirects } from "./src/lib/buildRedirects";
import rehypeCodeHeader from "./src/lib/rehypeCodeHeader";
import rehypeExternalLinks from "./src/lib/rehypeExternalLinks";
import rehypeHeadingOrder from "./src/lib/rehypeHeadingOrder";
import rehypeMermaidDual from "./src/lib/rehypeMermaidDual";
import rehypeSlug from "./src/lib/rehypeSlug";
import rehypeTableWrap from "./src/lib/rehypeTableWrap";
import rehypeTaskListWrap from "./src/lib/rehypeTaskListWrap";
import remarkCallout from "./src/lib/remarkCallout";

const pkgDir = fileURLToPath(new URL(".", import.meta.url));
// FOLIO_ROOT is the consumer project (set by the CLI); default to this package for local dev.
const projectRoot = process.env.FOLIO_ROOT ?? pkgDir;
const contentDir =
  process.env.FOLIO_CONTENT_DIR ?? path.resolve(pkgDir, folioConfig.contentDir);

function findMdFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true, encoding: "utf8" })
    .filter((rel) => rel.endsWith(".md"))
    .map((rel) => path.join(dir, rel));
}

function stripHtmlComments(): import("astro").AstroIntegration {
  return {
    name: "strip-html-comments",
    hooks: {
      "astro:build:done": ({ dir, pages }) => {
        const base = fileURLToPath(dir);
        for (const { pathname } of pages) {
          const candidates = [
            path.join(base, pathname, "index.html"),
            path.join(base, `${pathname.replace(/\/$/, "")}.html`),
          ];
          for (const file of candidates) {
            if (existsSync(file)) {
              const original = readFileSync(file, "utf-8");
              const stripped = original.replace(/<!--[\s\S]*?-->/g, "");
              if (stripped !== original) writeFileSync(file, stripped, "utf-8");
              break;
            }
          }
        }
      },
    },
  };
}

function noPlainMdFiles(): import("astro").AstroIntegration {
  return {
    name: "no-plain-md-files",
    hooks: {
      "astro:config:setup": () => {
        const mdFiles = findMdFiles(contentDir);
        if (mdFiles.length > 0) {
          throw new Error(
            `Plain .md files are not supported — rename these to .mdx:\n${mdFiles.map((f) => `  ${f}`).join("\n")}`,
          );
        }
      },
    },
  };
}

export default defineConfig({
  redirects: buildRedirects(contentDir),
  outDir: path.join(projectRoot, "dist"),
  compressHTML: true,
  publicDir: path.join(projectRoot, "public"),
  integrations: [stripHtmlComments(), noPlainMdFiles(), react(), mdx()],
  markdown: {
    processor: unified({
      remarkPlugins: [remarkDirective, remarkCallout],
      rehypePlugins: [
        // Cast: third-party plugin types come from a different hast/unified copy than Astro's.
        rehypeMermaidDual as never,
        rehypeSlug,
        rehypeHeadingOrder,
        rehypeTaskListWrap,
        rehypeExternalLinks,
        rehypeTableWrap,
        [
          rehypeAutolinkHeadings,
          {
            behavior: "prepend",
            properties: {
              className: ["mdx-heading-anchor"],
              ariaLabel: "Link to this section",
              ariaHidden: "true",
              dataHeadingAnchor: "true",
            },
            content: [],
          },
        ],
        [
          rehypePrettyCode as never,
          {
            themes: { light: "github-light", dark: "github-dark" },
            defaultLang: { block: "text" },
          },
        ],
        rehypeCodeHeader,
      ],
    }),
    syntaxHighlight: false,
  },
  vite: {
    plugins: [tailwindcss()],
    resolve: {
      alias: [
        { find: "@", replacement: path.join(pkgDir, "src") },
        // The site config comes from the consumer project; everything else from this package.
        {
          find: "@root/folio.config",
          replacement: path.join(projectRoot, "folio.config.ts"),
        },
        { find: "@root", replacement: pkgDir },
      ],
    },
  },
});
