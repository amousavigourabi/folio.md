import type { Browser, Locator, Page } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  baseUrl,
  launchBrowser,
  newContext,
  openPage,
  softNavigate,
} from "./helpers";

let browser: Browser;

beforeAll(async () => {
  browser = await launchBrowser();
});
afterAll(async () => {
  await browser.close();
});

const input = (page: Page): Locator => page.locator("#site-search");
const listbox = (page: Page): Locator =>
  page.getByRole("listbox", { name: "Search results" });
const options = (page: Page): Locator => page.getByRole("option");
const selected = (page: Page) =>
  options(page).evaluateAll((els) =>
    els.map((e) => e.getAttribute("aria-selected") === "true"),
  );
const optionTitles = (page: Page) =>
  options(page).evaluateAll((els) =>
    els.map((e) => e.querySelector("p")?.textContent ?? ""),
  );

/** Focuses the box (which lazy-loads the index) and types, once the index has arrived. */
async function search(page: Page, text: string) {
  const alreadyLoaded = await page.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .some((e) => e.name.endsWith("/search-index.json")),
  );
  const loaded = alreadyLoaded
    ? undefined
    : page.waitForResponse((r) => r.url().endsWith("/search-index.json"));
  await input(page).focus();
  await loaded;
  await input(page).fill(text);
}

describe("search", () => {
  it("loads the index lazily, once", async () => {
    const { context } = await newContext(browser);
    const { page } = await openPage(context, "/guide/configuration");
    const requests: string[] = [];
    page.on(
      "request",
      (r) => r.url().endsWith("/search-index.json") && requests.push(r.url()),
    );

    await page.waitForTimeout(500);
    expect(requests, "nothing is fetched before the box is used").toEqual([]);

    await search(page, "conf");
    await input(page).blur();
    await input(page).focus();
    expect(requests).toHaveLength(1);
    await context.close();
  });

  it("shows ranked results for a query and closes for no match or an empty box", async () => {
    const { context } = await newContext(browser);
    const { page, errors } = await openPage(context, "/");

    expect(await input(page).getAttribute("role")).toBe("combobox");
    expect(await input(page).getAttribute("aria-expanded")).toBe("false");
    expect(await listbox(page).count()).toBe(0);

    await search(page, "configuration");
    await expect.poll(() => options(page).count()).toBeGreaterThan(0);
    expect(await input(page).getAttribute("aria-expanded")).toBe("true");
    expect((await optionTitles(page))[0]).toBe("Configuration");
    expect(
      await options(page).first().locator("p").count(),
      "title and description",
    ).toBe(2);

    await input(page).fill("zzzzqqqq");
    await expect.poll(() => listbox(page).count()).toBe(0);
    expect(await input(page).getAttribute("aria-expanded")).toBe("false");

    await input(page).fill("configuration");
    await expect.poll(() => options(page).count()).toBeGreaterThan(0);
    await input(page).fill("");
    await expect.poll(() => listbox(page).count()).toBe(0);
    expect(errors).toEqual([]);
    await context.close();
  });

  it("moves the active result with the arrow keys, clamped at both ends", async () => {
    const { context } = await newContext(browser);
    const { page } = await openPage(context, "/");
    await search(page, "page");
    await expect.poll(() => options(page).count()).toBeGreaterThan(1);
    const n = await options(page).count();

    expect((await selected(page)).some(Boolean)).toBe(false);
    await page.keyboard.press("ArrowDown");
    expect((await selected(page)).indexOf(true)).toBe(0);
    await page.keyboard.press("ArrowDown");
    expect((await selected(page)).indexOf(true)).toBe(1);
    await page.keyboard.press("ArrowUp");
    expect((await selected(page)).indexOf(true)).toBe(0);
    await page.keyboard.press("ArrowUp");
    expect((await selected(page)).some(Boolean)).toBe(false);
    for (let i = 0; i < n + 3; i++) await page.keyboard.press("ArrowDown");
    expect((await selected(page)).indexOf(true)).toBe(n - 1);
    await context.close();
  });

  it("follows the pointer: hover activates, click and mouse-down navigate", async () => {
    const { context } = await newContext(browser);
    const { page } = await openPage(context, "/");
    const index: { slug: string; title: string }[] = await (
      await fetch(`${baseUrl()}/search-index.json`)
    ).json();

    await search(page, "page");
    await expect.poll(() => options(page).count()).toBeGreaterThan(1);
    await options(page).nth(1).hover();
    expect((await selected(page)).indexOf(true)).toBe(1);

    const title = (await optionTitles(page))[1];
    const slug = index.find((e) => e.title === title)?.slug as string;
    await options(page).nth(1).click();
    await page.waitForURL(new RegExp(`/${slug}/?$`));
    await expect.poll(() => input(page).inputValue()).toBe("");
    await expect.poll(() => listbox(page).count()).toBe(0);
    await context.close();
  });

  it("Enter opens the active result and does nothing without one", async () => {
    const { context } = await newContext(browser);
    const { page } = await openPage(context, "/");
    const index: { slug: string; title: string }[] = await (
      await fetch(`${baseUrl()}/search-index.json`)
    ).json();

    await search(page, "deployment");
    await expect.poll(() => options(page).count()).toBeGreaterThan(0);
    await page.keyboard.press("Enter");
    expect(
      new URL(page.url()).pathname,
      "no active result, no navigation",
    ).toBe("/");
    expect(await options(page).count()).toBeGreaterThan(0);

    const title = (await optionTitles(page))[0];
    const slug = index.find((e) => e.title === title)?.slug as string;
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await page.waitForURL(new RegExp(`/${slug}/?$`));
    await context.close();
  });

  it("closes on Escape (and blurs) or an outside click", async () => {
    const { context } = await newContext(browser);
    const { page } = await openPage(context, "/");

    // Escape: results close and focus leaves the box. (Chrome also clears a
    // type=search field on Escape itself, so the text is deliberately not asserted.)
    await search(page, "page");
    await expect.poll(() => options(page).count()).toBeGreaterThan(0);
    await page.keyboard.press("Escape");
    await expect.poll(() => listbox(page).count()).toBe(0);
    expect(await input(page).getAttribute("aria-expanded")).toBe("false");
    expect(await page.evaluate(() => document.activeElement?.id)).not.toBe(
      "site-search",
    );

    // Outside click: results close, the query stays
    await search(page, "page");
    await expect.poll(() => options(page).count()).toBeGreaterThan(0);
    await page.mouse.click(700, 600); // main content, outside the search box
    await expect.poll(() => listbox(page).count()).toBe(0);
    expect(await input(page).inputValue()).toBe("page");
    await context.close();
  });

  it("clears itself when the page changes", async () => {
    const { context } = await newContext(browser);
    const { page, errors } = await openPage(context, "/guide/configuration");

    await search(page, "page");
    await expect.poll(() => options(page).count()).toBeGreaterThan(0);
    await softNavigate(page, "/guide/deployment");
    await expect.poll(() => input(page).inputValue()).toBe("");
    expect(await listbox(page).count()).toBe(0);
    expect(await input(page).getAttribute("aria-expanded")).toBe("false");
    expect(errors).toEqual([]);
    await context.close();
  });

  it("works on narrow screens", async () => {
    const { context } = await newContext(browser, {
      viewport: { width: 600, height: 800 },
    });
    const { page, errors } = await openPage(context, "/");

    expect(await input(page).isVisible()).toBe(true);
    await search(page, "configuration");
    await expect.poll(() => options(page).count()).toBeGreaterThan(0);
    expect((await optionTitles(page))[0]).toBe("Configuration");
    expect(errors).toEqual([]);
    await context.close();
  });
});
