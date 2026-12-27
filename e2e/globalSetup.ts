import { existsSync, readFileSync, statSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { extname, join, normalize, resolve, sep } from "node:path";
import type { TestProject } from "vitest/node";

declare module "vitest" {
  export interface ProvidedContext {
    baseUrl: string;
  }
}

const dist = resolve(import.meta.dirname, "../dist");

const contentTypes: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json",
  ".xml": "application/xml",
  ".png": "image/png",
  ".txt": "text/plain; charset=utf-8",
};

/** Maps a URL path to a file in dist/: exact file, or `<dir>/index.html`. */
function resolveFile(urlPath: string): string | null {
  const full = join(dist, normalize(decodeURIComponent(urlPath)));
  if (full !== dist && !full.startsWith(dist + sep)) return null; // path traversal
  if (existsSync(full) && statSync(full).isFile()) return full;
  const index = join(full, "index.html");
  return existsSync(index) ? index : null;
}

let server: Server;

export async function setup(project: TestProject) {
  if (!existsSync(join(dist, "index.html"))) {
    throw new Error(
      "e2e: dist/ is missing. Run `bun run build` first (or use `bun run test:e2e`).",
    );
  }

  server = createServer((req, res) => {
    const file = resolveFile((req.url ?? "/").split(/[?#]/)[0]);
    const notFound = join(dist, "404.html");
    const target = file ?? (existsSync(notFound) ? notFound : null);
    if (!target) {
      res.writeHead(404).end("Not found");
      return;
    }
    res.writeHead(file ? 200 : 404, {
      "Content-Type":
        contentTypes[extname(target)] ?? "application/octet-stream",
    });
    res.end(readFileSync(target));
  });

  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const { port } = server.address() as AddressInfo;
  project.provide("baseUrl", `http://127.0.0.1:${port}`);
}

export async function teardown() {
  await new Promise<void>((done) => server.close(() => done()));
}
