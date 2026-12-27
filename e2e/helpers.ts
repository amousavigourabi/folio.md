import {
  type Browser,
  type BrowserContext,
  chromium,
  type Page,
} from "playwright";
import { expect, inject } from "vitest";

export const baseUrl = () => inject("baseUrl");

export function launchBrowser(): Promise<Browser> {
  return chromium.launch();
}

/**
 * New browser context with Google Tag Manager stubbed out, so tests never hit
 * the network. `gtmRequests` records every attempt to load it.
 */
export async function newContext(
  browser: Browser,
  options: Parameters<Browser["newContext"]>[0] = {},
): Promise<{ context: BrowserContext; gtmRequests: string[] }> {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 }, // above the xl breakpoint: sidebar + TOC visible
    colorScheme: "light",
    ...options,
  });
  const gtmRequests: string[] = [];
  await context.route(/googletagmanager\.com/, (route) => {
    gtmRequests.push(route.request().url());
    return route.fulfill({
      status: 200,
      contentType: "application/javascript",
      body: "",
    });
  });
  return { context, gtmRequests };
}

/** Opens a page and collects uncaught errors and console errors. */
export async function openPage(context: BrowserContext, path: string) {
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(`${baseUrl()}${path}`);
  return { page, errors };
}

/**
 * Navigates through the desktop sidebar (Astro's ClientRouter, no full reload).
 * Throws if the page did a hard reload instead, which would hide persistence bugs.
 */
export async function softNavigate(page: Page, href: string) {
  await page.evaluate(() => {
    (window as unknown as { __alive: boolean }).__alive = true;
  });
  await page.locator(`aside a[href="${href}"]`).first().click();
  await page.waitForURL(new RegExp(`${href}$`), { waitUntil: "commit" });
  await expect
    .poll(() => page.evaluate(() => document.readyState))
    .toBe("complete");
  const alive = await page.evaluate(
    () => (window as unknown as { __alive?: boolean }).__alive === true,
  );
  expect(alive, `navigating to ${href} reloaded the page`).toBe(true);
}

export const isDark = (page: Page) =>
  page.evaluate(() => document.documentElement.classList.contains("dark"));
