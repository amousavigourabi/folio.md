import { H2, H3, H4, H5, H6, H6Error } from "./Heading";

/**
 * Only headings need a component: they shift one level down (the page title is
 * the h1) and reject h6. Everything else is styled by `.mdx-content` selectors
 * in global.css; links and tables are adjusted by rehype plugins.
 */
export const mdxComponents = {
  h1: H2,
  h2: H3,
  h3: H4,
  h4: H5,
  h5: H6,
  h6: H6Error,
};
