import type { Browser, Locator, Page } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { launchBrowser, newContext, openPage } from "./helpers";

const NARROW = { viewport: { width: 800, height: 900 } };
let browser: Browser;

beforeAll(async () => {
  browser = await launchBrowser();
});
afterAll(async () => {
  await browser.close();
});

const openButton = (page: Page): Locator =>
  page.getByRole("button", { name: "Open navigation" });
const closeButton = (page: Page): Locator =>
  page.getByRole("button", { name: "Close navigation" });
const drawer = (page: Page): Locator =>
  page.locator('[role="dialog"][aria-label="Navigation"]');
const backdrop = (page: Page): Locator =>
  page.locator("div.fixed.inset-0.z-30");
const drawerSection = (page: Page, name: string): Locator =>
  drawer(page).getByRole("button", { name, exact: true });
const drawerCurrent = (page: Page) =>
  drawer(page)
    .locator('a[aria-current="page"]')
    .evaluateAll((els) => els.map((e) => e.getAttribute("href")));

/** The drawer slides in with a CSS transition, so "open" means inert-free and on screen. */
const isOpen = async (page: Page) =>
  drawer(page).evaluate(
    (el) =>
      !(el as HTMLElement).inert && el.getBoundingClientRect().right > 100,
  );
const isClosed = async (page: Page) =>
  drawer(page).evaluate(
    (el) => (el as HTMLElement).inert && el.getBoundingClientRect().right <= 0,
  );

describe("mobile menu", () => {
  it("is closed by default on narrow screens", async () => {
    const { context } = await newContext(browser, NARROW);
    const { page, errors } = await openPage(context, "/guide/configuration");

    expect(await openButton(page).isVisible()).toBe(true);
    expect(await openButton(page).getAttribute("aria-expanded")).toBe("false");
    await expect.poll(() => isClosed(page)).toBe(true);
    expect(
      await backdrop(page).evaluate((el) => getComputedStyle(el).opacity),
    ).toBe("0");
    expect(errors).toEqual([]);
    await context.close();
  });

  it("is not shown on desktop", async () => {
    const { context } = await newContext(browser);
    const { page } = await openPage(context, "/guide/configuration");

    expect(await openButton(page).isVisible()).toBe(false);
    expect(await drawer(page).isVisible()).toBe(false);
    await context.close();
  });

  it("opens: focuses the close button, locks scrolling and shows the nav", async () => {
    const { context } = await newContext(browser, NARROW);
    const { page } = await openPage(context, "/guide/configuration");

    await openButton(page).click();
    await expect.poll(() => isOpen(page)).toBe(true);
    expect(await openButton(page).getAttribute("aria-expanded")).toBe("true");
    await expect
      .poll(() =>
        page.evaluate(() => document.activeElement?.getAttribute("aria-label")),
      )
      .toBe("Close navigation");
    expect(await page.evaluate(() => document.body.style.overflow)).toBe(
      "hidden",
    );
    await expect
      .poll(() => backdrop(page).evaluate((el) => getComputedStyle(el).opacity))
      .toBe("1");

    expect(await drawer(page).getAttribute("aria-modal")).toBe("true");
    await context.close();
  });

  it("shows the navigation with the current page revealed", async () => {
    const { context } = await newContext(browser, NARROW);
    const { page } = await openPage(context, "/guide/configuration");

    await openButton(page).click();
    await expect.poll(() => isOpen(page)).toBe(true);
    await expect
      .poll(() => drawerCurrent(page))
      .toEqual(["/guide/configuration"]);
    expect(
      await drawerSection(page, "Guide").getAttribute("aria-expanded"),
    ).toBe("true");
    expect(
      await drawerSection(page, "Project").getAttribute("aria-expanded"),
    ).toBe("false");
    await context.close();
  });

  it("closes with Escape, the close button and the backdrop, and restores scrolling", async () => {
    const { context } = await newContext(browser, NARROW);
    const { page } = await openPage(context, "/guide/configuration");

    const closers: [string, () => Promise<unknown>][] = [
      ["Escape", () => page.keyboard.press("Escape")],
      ["close button", () => closeButton(page).click()],
      ["backdrop", () => page.mouse.click(600, 500)],
    ];
    for (const [name, close] of closers) {
      await openButton(page).click();
      await expect
        .poll(() => isOpen(page), { message: `open before ${name}` })
        .toBe(true);
      await close();
      await expect
        .poll(() => isClosed(page), { message: `closed by ${name}` })
        .toBe(true);
      expect(await openButton(page).getAttribute("aria-expanded")).toBe(
        "false",
      );
      expect(await page.evaluate(() => document.body.style.overflow)).toBe("");
    }
    await context.close();
  });

  it("stays open while toggling sections, and closes when a link is followed", async () => {
    const { context } = await newContext(browser, NARROW);
    const { page, errors } = await openPage(context, "/guide/configuration");
    await page.evaluate(() => {
      (window as unknown as { __alive: boolean }).__alive = true;
    });

    await openButton(page).click();
    await drawerSection(page, "Reference").click();
    expect(
      await drawerSection(page, "Reference").getAttribute("aria-expanded"),
    ).toBe("true");
    expect(await isOpen(page)).toBe(true);

    await drawer(page).locator('a[href="/reference/icons"]').click();
    await page.waitForURL(/reference\/icons$/, { waitUntil: "commit" });
    await expect.poll(() => isClosed(page)).toBe(true);
    expect(await page.evaluate(() => document.body.style.overflow)).toBe("");
    expect(
      await page.evaluate(
        () => (window as unknown as { __alive?: boolean }).__alive,
      ),
      "followed as a soft navigation",
    ).toBe(true);

    // Reopening shows the new current page
    await openButton(page).click();
    await expect.poll(() => isOpen(page)).toBe(true);
    await expect.poll(() => drawerCurrent(page)).toEqual(["/reference/icons"]);

    // The logo link goes home and closes the drawer too
    await drawer(page).locator('a[href="/"]').first().click();
    await page.waitForURL(/\/$/, { waitUntil: "commit" });
    await expect.poll(() => isClosed(page)).toBe(true);

    await openButton(page).click();
    await expect.poll(() => drawerCurrent(page)).toEqual(["/"]);
    expect(errors).toEqual([]);
    await context.close();
  });

  it("is keyboard reachable only while open", async () => {
    const { context } = await newContext(browser, NARROW);
    const { page } = await openPage(context, "/guide/configuration");

    expect(await drawer(page).evaluate((el) => (el as HTMLElement).inert)).toBe(
      true,
    );
    await openButton(page).click();
    await expect.poll(() => isOpen(page)).toBe(true);
    expect(await drawer(page).evaluate((el) => (el as HTMLElement).inert)).toBe(
      false,
    );
    await context.close();
  });
});
