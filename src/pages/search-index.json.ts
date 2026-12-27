import type { APIRoute } from "astro";
import { getDocs, isContentPage } from "@/lib/docs";
import { idToHref, SECTION_SENTINEL } from "@/lib/nav";

export const prerender = true;

export const GET: APIRoute = async () => {
  const all = await getDocs();
  const sectionTitles = new Map(
    all
      .filter((d) => d.id.endsWith(`/${SECTION_SENTINEL}`))
      .map((d) => [d.id.slice(0, -SECTION_SENTINEL.length - 1), d.data.title]),
  );
  const docs = all.filter(isContentPage);
  const index = docs.map((doc) => ({
    slug: idToHref(doc.id).replace(/^\//, ""),
    // Section index pages are titled "Overview"; search by section name instead.
    title: doc.id.endsWith("/index")
      ? (sectionTitles.get(doc.id.slice(0, -"/index".length)) ?? doc.data.title)
      : doc.data.title,
    description: doc.data.description ?? "",
  }));
  return new Response(JSON.stringify(index), {
    headers: { "Content-Type": "application/json" },
  });
};
