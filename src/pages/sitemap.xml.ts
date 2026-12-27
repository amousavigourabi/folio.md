import config from "@root/folio.config";
import type { APIRoute } from "astro";
import { getIndexablePages } from "@/lib/docs";

export const prerender = true;

export const GET: APIRoute = async () => {
  const base = config.siteUrl.replace(/\/$/, "");
  const pages = await getIndexablePages();

  const urls = pages.map(({ href, modified }) => {
    const lastmod = modified
      ? `\n    <lastmod>${modified.toISOString().slice(0, 10)}</lastmod>`
      : "";
    return `  <url>\n    <loc>${base}${href}</loc>${lastmod}\n  </url>`;
  });

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join("\n")}
</urlset>`;

  return new Response(xml, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
};
