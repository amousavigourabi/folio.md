import type { Browser, Locator, Page } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  isDark,
  launchBrowser,
  newContext,
  openPage,
  softNavigate,
} from "./helpers";

const PATH = "/guide/configuration";
let browser: Browser;

beforeAll(async () => {
  browser = await launchBrowser();
});
afterAll(async () => {
  await browser.close();
});

const toggle = (page: Page): Locator =>
  page.locator('nav[aria-label="Site header"] #theme-toggle');

describe("theme toggle", () => {
  it("toggles, persists and stays in sync across navigation and reload", async () => {
    const { context } = await newContext(browser);
    const { page, errors } = await openPage(context, PATH);
    const button = toggle(page);

    // Initial light state
    await expect.poll(() => button.count()).toBe(1);
    await expect
      .poll(() => button.getAttribute("aria-label"))
      .toBe("Switch to dark mode");
    await expect.poll(() => button.getAttribute("aria-pressed")).toBe("false");
    expect(await isDark(page)).toBe(false);
    await expect.poll(() => button.locator("svg:visible").count()).toBe(1); // moon only

    // Switch to dark
    await button.click();
    expect(await isDark(page)).toBe(true);
    expect(await page.evaluate(() => localStorage.getItem("theme"))).toBe(
      "dark",
    );
    await expect
      .poll(() => button.getAttribute("aria-label"))
      .toBe("Switch to light mode");
    await expect.poll(() => button.getAttribute("aria-pressed")).toBe("true");
    await expect.poll(() => button.locator("svg:visible").count()).toBe(1); // sun only

    // Soft navigation keeps theme and button state
    await softNavigate(page, "/guide/deployment");
    expect(await isDark(page)).toBe(true);
    await expect
      .poll(() => button.getAttribute("aria-label"))
      .toBe("Switch to light mode");
    await expect.poll(() => button.getAttribute("aria-pressed")).toBe("true");

    // Back to light
    await button.click();
    expect(await isDark(page)).toBe(false);
    expect(await page.evaluate(() => localStorage.getItem("theme"))).toBe(
      "light",
    );
    await expect
      .poll(() => button.getAttribute("aria-label"))
      .toBe("Switch to dark mode");

    // Dark again, then a hard reload
    await button.click();
    await page.reload();
    expect(await isDark(page)).toBe(true);
    await expect
      .poll(() => button.getAttribute("aria-label"))
      .toBe("Switch to light mode");
    await expect.poll(() => button.getAttribute("aria-pressed")).toBe("true");

    // Keyboard
    await button.focus();
    await page.keyboard.press("Enter");
    expect(await isDark(page)).toBe(false);

    expect(errors).toEqual([]);
    await context.close();
  });

  it("follows the OS dark preference when nothing is stored", async () => {
    const { context } = await newContext(browser, { colorScheme: "dark" });
    const { page, errors } = await openPage(context, PATH);

    expect(await isDark(page)).toBe(true);
    await expect
      .poll(() => toggle(page).getAttribute("aria-label"))
      .toBe("Switch to light mode");
    await expect
      .poll(() => toggle(page).getAttribute("aria-pressed"))
      .toBe("true");
    expect(errors).toEqual([]);
    await context.close();
  });
});
