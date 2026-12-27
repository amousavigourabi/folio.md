import type { Browser, Locator, Page } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { launchBrowser, newContext, openPage, softNavigate } from "./helpers";

let browser: Browser;

beforeAll(async () => {
  browser = await launchBrowser();
});
afterAll(async () => {
  await browser.close();
});

const sidebar = (page: Page): Locator =>
  page.locator('aside[aria-label="Sidebar"] nav[aria-label="Site navigation"]');
const section = (page: Page, name: string): Locator =>
  sidebar(page).getByRole("button", { name, exact: true });
const link = (page: Page, href: string): Locator =>
  sidebar(page).locator(`a[href="${href}"]`);
const currentLinks = (page: Page) =>
  sidebar(page)
    .locator('a[aria-current="page"]')
    .evaluateAll((els) => els.map((e) => e.getAttribute("href")));
const expanded = (page: Page, name: string) =>
  section(page, name).getAttribute("aria-expanded");

describe("sidebar", () => {
  it("renders the nav with the current page's section expanded", async () => {
    const { context } = await newContext(browser);
    const { page, errors } = await openPage(context, "/guide/configuration");

    await expect
      .poll(() => currentLinks(page))
      .toEqual(["/guide/configuration"]);
    expect(await expanded(page, "Guide")).toBe("true");
    expect(await expanded(page, "Project")).toBe("false");
    expect(await expanded(page, "Reference")).toBe("false");

    expect(await link(page, "/guide/writing-content").isVisible()).toBe(true);
    expect(await link(page, "/project/contributing").isVisible()).toBe(false);
    expect(await link(page, "/reference/icons").isVisible()).toBe(false);

    // Top-level page with an icon, and a section with an icon
    expect(await link(page, "/").isVisible()).toBe(true);
    expect(await link(page, "/").locator("svg").count()).toBe(1);
    expect(
      await section(page, "Guide").locator("svg").count(),
    ).toBeGreaterThanOrEqual(2); // icon + chevron
    expect(await section(page, "Guide").getAttribute("data-active")).toBeNull();

    expect(errors).toEqual([]);
    await context.close();
  });

  it("expands the right section on a hard load elsewhere", async () => {
    const { context } = await newContext(browser);
    const { page } = await openPage(context, "/project/contributing");

    await expect
      .poll(() => currentLinks(page))
      .toEqual(["/project/contributing"]);
    expect(await expanded(page, "Project")).toBe("true");
    expect(await expanded(page, "Guide")).toBe("false");
    expect(await link(page, "/guide/writing-content").isVisible()).toBe(false);
    await context.close();
  });

  it("marks only the home link current on the home page", async () => {
    const { context } = await newContext(browser);
    const { page } = await openPage(context, "/");

    await expect.poll(() => currentLinks(page)).toEqual(["/"]);
    for (const name of ["Guide", "Project", "Reference"]) {
      expect(await expanded(page, name)).toBe("false");
    }
    await context.close();
  });

  it("toggles sections with mouse and keyboard", async () => {
    const { context } = await newContext(browser);
    const { page } = await openPage(context, "/guide/configuration");

    await section(page, "Project").click();
    expect(await expanded(page, "Project")).toBe("true");
    expect(await link(page, "/project/contributing").isVisible()).toBe(true);
    await section(page, "Project").click();
    expect(await expanded(page, "Project")).toBe("false");
    expect(await link(page, "/project/contributing").isVisible()).toBe(false);

    await section(page, "Reference").focus();
    await page.keyboard.press("Enter");
    expect(await expanded(page, "Reference")).toBe("true");
    expect(await link(page, "/reference/icons").isVisible()).toBe(true);
    await page.keyboard.press("Space");
    expect(await expanded(page, "Reference")).toBe("false");
    await context.close();
  });

  it("flags a collapsed section that contains the current page", async () => {
    const { context } = await newContext(browser);
    const { page } = await openPage(context, "/guide/configuration");

    await section(page, "Guide").click(); // collapse it
    expect(await expanded(page, "Guide")).toBe("false");
    expect(
      await section(page, "Guide").getAttribute("data-active"),
    ).not.toBeNull();
    expect(
      await section(page, "Project").getAttribute("data-active"),
    ).toBeNull();

    await section(page, "Guide").click(); // expand again
    expect(await section(page, "Guide").getAttribute("data-active")).toBeNull();
    await context.close();
  });

  it("follows the current page across navigation", async () => {
    const { context } = await newContext(browser);
    const { page, errors } = await openPage(context, "/guide/configuration");

    await section(page, "Reference").click(); // open a section to reach its pages
    await softNavigate(page, "/reference/icons");
    await expect.poll(() => currentLinks(page)).toEqual(["/reference/icons"]);
    // Each page is rendered fresh: only the section holding the current page is open
    expect(await expanded(page, "Reference")).toBe("true");
    expect(await expanded(page, "Guide")).toBe("false");
    expect(await section(page, "Guide").getAttribute("data-active")).toBeNull();

    // Collapsing the section that holds the current page flags it
    await section(page, "Reference").click();
    expect(
      await section(page, "Reference").getAttribute("data-active"),
    ).not.toBeNull();

    // Home link
    await page
      .locator('nav[aria-label="Site header"] a[href="/"]:visible')
      .click();
    await page.waitForURL(/\/$/, { waitUntil: "commit" });
    await expect.poll(() => currentLinks(page)).toEqual(["/"]);
    expect(await expanded(page, "Reference")).toBe("false");
    expect(
      await section(page, "Reference").getAttribute("data-active"),
    ).toBeNull();

    // Back and forward
    await page.goBack();
    await expect.poll(() => currentLinks(page)).toEqual(["/reference/icons"]);
    expect(await expanded(page, "Reference")).toBe("true");
    await page.goForward();
    await expect.poll(() => currentLinks(page)).toEqual(["/"]);

    expect(errors).toEqual([]);
    await context.close();
  });

  it("is hidden on narrow screens (the drawer replaces it)", async () => {
    const { context } = await newContext(browser, {
      viewport: { width: 800, height: 900 },
    });
    const { page } = await openPage(context, "/guide/configuration");

    expect(await sidebar(page).isVisible()).toBe(false);
    await context.close();
  });
});
