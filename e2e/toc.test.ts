import type { Browser, Page } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { launchBrowser, newContext, openPage, softNavigate } from "./helpers";

const PATH = "/guide/configuration";
let browser: Browser;

beforeAll(async () => {
  browser = await launchBrowser();
});
afterAll(async () => {
  await browser.close();
});

const toc = (page: Page) => page.locator('nav[aria-label="On this page"]');
const tocHrefs = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('nav[aria-label="On this page"] a')].map(
      (a) => a.getAttribute("href") as string,
    ),
  );
const currentHrefs = (page: Page) =>
  toc(page)
    .locator("a[aria-current]")
    .evaluateAll((els) => els.map((e) => e.getAttribute("href")));

/** Scrolls instantly so `href`'s heading sits near the top of the viewport. */
async function jumpTo(page: Page, href: string) {
  await page.evaluate((id) => {
    const el = document.getElementById(id.slice(1)) as HTMLElement;
    window.scrollTo({
      top: el.getBoundingClientRect().top + window.scrollY - 80,
      behavior: "instant",
    });
  }, href);
}

/**
 * Headings that can reach the top band alone: no other TOC heading within 260px
 * on either side, and far enough from the page end to scroll to. Otherwise
 * "which heading is current" is legitimately ambiguous.
 */
function isolatedHeadings(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const hrefs = [
      ...document.querySelectorAll('nav[aria-label="On this page"] a'),
    ].map((a) => a.getAttribute("href") as string);
    const maxScroll =
      document.documentElement.scrollHeight - window.innerHeight;
    const ys = hrefs.map(
      (id) =>
        (
          document.getElementById(id.slice(1)) as HTMLElement
        ).getBoundingClientRect().top + window.scrollY,
    );
    return hrefs.filter(
      (_, i) =>
        ys[i] - 80 <= maxScroll &&
        (i === hrefs.length - 1 || ys[i + 1] - ys[i] > 260) &&
        (i === 0 || ys[i] - ys[i - 1] > 260),
    );
  });
}

describe("table of contents", () => {
  it("lists real headings and follows the scroll position", async () => {
    const { context } = await newContext(browser);
    const { page, errors } = await openPage(context, PATH);

    await expect.poll(() => toc(page).isVisible()).toBe(true);
    const hrefs = await tocHrefs(page);
    expect(hrefs.length).toBeGreaterThan(3);
    expect(
      await toc(page).locator("li.pl-3").count(),
      "h2 entries are indented",
    ).toBeGreaterThan(0);

    const missing = await page.evaluate(
      (ids) => ids.filter((id) => !document.getElementById(id.slice(1))),
      hrefs,
    );
    expect(missing, "every link targets an existing heading").toEqual([]);
    expect(
      await currentHrefs(page),
      "nothing is current before scrolling",
    ).toEqual([]);

    const isolated = await isolatedHeadings(page);
    expect(isolated.length).toBeGreaterThanOrEqual(3);
    for (const href of [
      isolated[0],
      isolated[Math.floor(isolated.length / 2)],
      isolated.at(-1) as string,
    ]) {
      await jumpTo(page, href);
      await expect.poll(() => currentHrefs(page)).toEqual([href]);
    }

    // Clicking an entry scrolls to its heading and marks it current
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await toc(page).locator("a").nth(2).click();
    await expect.poll(() => currentHrefs(page)).toEqual([hrefs[2]]);
    const top = await page.evaluate(
      (id) =>
        Math.round(
          (
            document.getElementById(id.slice(1)) as HTMLElement
          ).getBoundingClientRect().top,
        ),
      hrefs[2],
    );
    expect(top).toBeGreaterThanOrEqual(-5);
    expect(top).toBeLessThan(400);

    expect(errors).toEqual([]);
    await context.close();
  });

  it("is rebuilt for each page on forward and back navigation", async () => {
    const { context } = await newContext(browser);
    const { page, errors } = await openPage(context, PATH);
    const original = await tocHrefs(page);

    await softNavigate(page, "/guide/deployment");
    await expect.poll(() => tocHrefs(page)).not.toEqual(original);
    const isolated = await isolatedHeadings(page);
    expect(isolated.length).toBeGreaterThanOrEqual(1);
    const target = isolated.at(-1) as string;
    await jumpTo(page, target);
    await expect.poll(() => currentHrefs(page)).toEqual([target]);

    await page.goBack();
    await page.waitForURL(/guide\/configuration/, { waitUntil: "commit" });
    await expect.poll(() => tocHrefs(page)).toEqual(original);
    const back = (await isolatedHeadings(page))[1];
    await jumpTo(page, back);
    await expect.poll(() => currentHrefs(page)).toEqual([back]);

    expect(errors).toEqual([]);
    await context.close();
  });

  it("is hidden below the xl breakpoint without errors", async () => {
    const { context } = await newContext(browser, {
      viewport: { width: 900, height: 800 },
    });
    const { page, errors } = await openPage(context, PATH);

    await expect.poll(() => toc(page).isVisible()).toBe(false);
    expect(errors).toEqual([]);
    await context.close();
  });

  it("does not break pages without headings", async () => {
    const { context } = await newContext(browser);
    const { page, errors } = await openPage(context, "/");

    await expect.poll(() => page.title()).not.toBe("");
    expect(errors).toEqual([]);
    await context.close();
  });
});
