import { z } from "astro/zod";
import { iconNames } from "./src/lib/iconNames";
import { valeAccept } from "./vale-accept";

const LIGHT_GRADIENT_DEFAULT = { from: "#e9e6df", to: "#e9e6df" } as const;
const DARK_GRADIENT_DEFAULT = { from: "#1d2330", to: "#1d2330" } as const;

const GradientSchema = (defaults: { from: string; to: string }) =>
  z
    .object({
      from: z.string().default(defaults.from),
      to: z.string().default(defaults.to),
    })
    .prefault({});

const FolioConfigSchema = z.object({
  name: z.string().min(1),
  description: z.string().min(1),
  contentDir: z.string().default("./docs"),
  lang: z.string().default("en"),
  siteUrl: z
    .string()
    .url()
    .refine((url) => url.startsWith("http://") || url.startsWith("https://"), {
      message: "siteUrl must start with http:// or https://",
    })
    .transform((url) => url.replace(/\/$/, "")),
  light: z
    .object({
      enabled: z.boolean().default(true),
      accentHue: z.number().min(0).max(360).optional(),
      gradient: GradientSchema(LIGHT_GRADIENT_DEFAULT),
      icons: z
        .object({
          favicon: z.string().optional(),
          appleTouchIcon: z.string().optional(),
        })
        .optional(),
    })
    .prefault({}),
  dark: z
    .object({
      enabled: z.boolean().default(false),
      accentHue: z.number().min(0).max(360).optional(),
      gradient: GradientSchema(DARK_GRADIENT_DEFAULT),
      icons: z
        .object({
          favicon: z.string().optional(),
        })
        .optional(),
    })
    .prefault({}),
  seo: z
    .object({
      locale: z
        .string()
        .transform((v) => v.replace(/_/g, "-"))
        .optional(),
      robots: z.string().optional(),
      twitterHandle: z.string().optional(),
    })
    .optional(),
  gaId: z.string().optional(),
  accentHue: z.number().min(0).max(360).optional(),
  editLink: z.object({ base: z.string() }).optional(),
  pagination: z.boolean().default(true),
  footer: z
    .object({
      text: z.string().optional(),
      links: z
        .array(z.object({ label: z.string(), href: z.string() }))
        .optional(),
    })
    .optional(),
  navbar: z
    .object({
      links: z
        .array(
          z.object({
            label: z.string(),
            href: z.string(),
            icon: z.enum(iconNames).optional(),
          }),
        )
        .optional(),
    })
    .optional(),
  vale: z
    .object({
      configFile: z.string().optional(),
      minErrorLevel: z
        .enum(["suggestion", "warning", "error"])
        .default("error"),
      accept: z.array(z.string()).optional(),
    })
    .prefault({}),
});

export type FolioConfig = z.infer<typeof FolioConfigSchema>;

export function defineFolioConfig(
  config: z.input<typeof FolioConfigSchema>,
): FolioConfig {
  const result = FolioConfigSchema.safeParse(config);
  if (!result.success) {
    const messages = result.error.issues
      .map((i) => `  ${i.path.join(".") || "(root)"}: ${i.message}`)
      .join("\n");
    throw new Error(`Invalid folio.config.ts:\n${messages}`);
  }
  if (result.data.siteUrl?.startsWith("http://")) {
    console.warn(
      "folio.md warning: siteUrl uses http:// — switch to https:// to ensure secure links in OG tags, sitemaps, and structured data.",
    );
  }
  return result.data;
}

const raw = {
  name: "folio.md",
  description: "A documentation site built with Astro and MDX.",
  contentDir: "./src/content/docs",
  siteUrl: "https://foliopages.dev",
  dark: { enabled: true },
  editLink: {
    base: "https://github.com/amousavigourabi/folio.md/edit/master/src/content/docs",
  },
  gaId: "G-B42W3W5WP3",
  vale: { accept: valeAccept },
} satisfies z.input<typeof FolioConfigSchema>;

export default defineFolioConfig(raw);
