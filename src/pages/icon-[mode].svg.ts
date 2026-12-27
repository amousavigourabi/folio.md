import config from "@root/folio.config";
import type { APIRoute, GetStaticPaths } from "astro";
import { generateIconSvg } from "@/lib/generateIconSvg";

export const prerender = true;

export const getStaticPaths = (() => [
  { params: { mode: "light" } },
  { params: { mode: "dark" } },
]) satisfies GetStaticPaths;

export const GET: APIRoute = ({ params }) => {
  const { from, to } = config[params.mode as "light" | "dark"].gradient;
  return new Response(generateIconSvg(from, to), {
    headers: { "Content-Type": "image/svg+xml" },
  });
};
