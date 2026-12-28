# folio.md

[![CI](https://github.com/amousavigourabi/folio.md/actions/workflows/ci.yml/badge.svg)](https://github.com/amousavigourabi/folio.md/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Built with Astro](https://img.shields.io/badge/Built%20with-Astro-FF5D01?logo=astro&logoColor=white)](https://astro.build)
[![Powered by Bun](https://img.shields.io/badge/Powered%20by-Bun-fbf0df?logo=bun&logoColor=black)](https://bun.sh)

A documentation site builder powered by Astro, MDX, and Tailwind CSS. Add it as a dependency to your project, point it at your docs folder, and build.

**Docs:** https://foliopages.dev | **Repository:** https://github.com/amousavigourabi/folio.md | **Default branch:** `master`

## Features

- Sidebar generated from your file tree
- Fuzzy search over page titles and descriptions via Fuse.js
- Mermaid diagrams rendered to SVG at build time
- Syntax highlighting via Shiki with copy-to-clipboard
- Light and dark themes with configurable gradient backgrounds
- Open Graph images, sitemap, and Atom feed generated at build time
- Google Analytics with GDPR cookie consent banner
- Internal link validation that fails the build on broken links
- Semantic HTML, ARIA landmarks, and keyboard navigation

## Install as a dependency

```bash
bun add github:amousavigourabi/folio.md       # bun
npm install github:amousavigourabi/folio.md   # npm
yarn add github:amousavigourabi/folio.md      # yarn
```

Then scaffold your configuration:

```bash
bunx folio init    # bun
npx folio init     # npm
yarn dlx folio init  # yarn
```

See the [Getting Started guide](src/content/docs/guide/05.Getting%20Started.mdx) for full setup instructions.

## Develop folio.md itself

To contribute to folio.md, install [Bun](https://bun.sh) and clone the repository:

```bash
git clone https://github.com/amousavigourabi/folio.md.git
cd folio.md
bun install
bun run dev
```

Open [http://localhost:4321](http://localhost:4321) to view the site.

## Commands

| Command                  | Action                                        |
|--------------------------|-----------------------------------------------|
| `bun run dev`            | Start local dev server at `localhost:4321`    |
| `bun run build`          | Validate links then build to `dist/`          |
| `bun run preview`        | Preview the production build locally          |
| `bun run validate-links` | Check internal links and report dead external links |
| `bun run lint`           | Lint with Biome                               |
| `bun run lint:fix`       | Lint with Biome and apply fixes               |
| `bun run check`          | Lint, then type-check with `tsc`              |
| `bun run prose`          | Lint content prose with Vale                  |
| `bun run test`           | Run tests with Vitest                         |
| `bun run test:coverage`  | Run tests with coverage                       |
| `bun run test:e2e`       | Build, then run browser tests with Playwright |

## Content

Docs live in `src/content/docs/` as `.mdx` files. Each file's frontmatter controls its title, nav icon, and other page settings (see the [page settings reference](https://foliopages.dev/reference/frontmatter)):

```mdx
---
title: My Page
icon: House
---
```

Sidebar order is determined by numeric filename prefixes (e.g. `01.Introduction.mdx`, `02.Setup.mdx`). Available icons are listed in `src/lib/iconNames.ts` and mapped in `src/components/NavIcon.tsx`.

## Project Structure

```
src/
├── content/docs/     # MDX documentation pages
├── components/       # React + Astro components
├── layouts/          # DocLayout.astro (main shell)
├── lib/              # nav builder, slugify, rehype plugins, SEO and feed helpers
├── pages/            # [...slug].astro (dynamic routing)
└── styles/           # global.css (Tailwind + theme vars)
scripts/
└── validate-links.ts # Run at build time to catch broken links
```

## Contributing

Bug reports, feature requests, and pull requests are welcome. Open issues at https://github.com/amousavigourabi/folio.md/issues and submit PRs against `master`. See [Contributing](https://foliopages.dev/project/contributing) for the full development guide.

## License

MIT. See [LICENSE](LICENSE).
