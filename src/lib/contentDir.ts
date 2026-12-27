import path from "node:path";
import config from "@root/folio.config";

/** Absolute content directory. The CLI sets FOLIO_CONTENT_DIR for consumer projects. */
export const contentDir =
  process.env.FOLIO_CONTENT_DIR ?? path.resolve(config.contentDir);
