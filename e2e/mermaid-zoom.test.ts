import type { Browser, Page } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { launchBrowser, newContext, openPage } from "./helpers";

const PATH = "/guide/writing-content";
let browser: Browser;

beforeAll(async () => {
  browser = await launchBrowser();
});
afterAll(async () => {
  await browser.close();
});

const box = (page: Page) => page.locator("#mermaid-modal-box");
// The box is the visible part of the modal under both implementations.
const modal = box;
const target = (page: Page) => box(page).locator(".mermaid-pan-target");
const zoomButton = (page: Page) =>
  page.locator("[data-mermaid-zoom]:visible").first();

/** The pan target's CSS transform as [scale, x, y]. */
async function transform(page: Page): Promise<number[]> {
  const t = await target(page).evaluate((el) => getComputedStyle(el).transform);
  const m = t.match(/matrix\(([^)]+)\)/);
  if (!m) return [1, 0, 0];
  const [a, , , , e, f] = m[1].split(",").map(Number);
  return [a, e, f];
}

async function open(page: Page) {
  const button = zoomButton(page);
  await button.scrollIntoViewIfNeeded();
  await button.dispatchEvent("click");
  await expect.poll(() => modal(page).isVisible()).toBe(true);
}

async function bounds(page: Page) {
  const b = await box(page).boundingBox();
  if (!b) throw new Error("modal box has no layout");
  return b;
}

const center = async (page: Page) => {
  const b = await bounds(page);
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};

describe("mermaid zoom modal", () => {
  it("opens with a clone of the active theme's diagram and closes via button, Escape and overlay", async () => {
    const { context } = await newContext(browser);
    const { page, errors } = await openPage(context, PATH);

    expect(await modal(page).isVisible()).toBe(false);
    await open(page);
    expect(await target(page).locator("svg").count()).toBe(1);
    const box0 = await bounds(page);
    expect(box0.width).toBeGreaterThan(400);

    // Close button
    await page.locator("#mermaid-modal-close").click();
    await expect.poll(() => modal(page).isVisible()).toBe(false);

    // Escape
    await open(page);
    await page.keyboard.press("Escape");
    await expect.poll(() => modal(page).isVisible()).toBe(false);

    // Overlay click (outside the box), but not a click inside the box
    await open(page);
    const c = await center(page);
    await page.mouse.click(c.x, c.y);
    expect(await modal(page).isVisible()).toBe(true);
    await page.mouse.click(8, 8);
    await expect.poll(() => modal(page).isVisible()).toBe(false);

    // Re-opening replaces rather than stacks the clone
    await open(page);
    expect(await target(page).count()).toBe(1);
    expect(errors).toEqual([]);
    await context.close();
  });

  it("pans on wheel, zooms on ctrl+wheel and resets on double click", async () => {
    const { context } = await newContext(browser);
    const { page } = await openPage(context, PATH);
    await open(page);
    const c = await center(page);
    await page.mouse.move(c.x, c.y);

    const [s0, x0, y0] = await transform(page);
    await page.mouse.wheel(0, 60);
    await expect.poll(async () => (await transform(page))[2]).toBeLessThan(y0);
    expect((await transform(page))[0]).toBe(s0);

    await page.keyboard.down("Control");
    await page.mouse.wheel(0, -200);
    await page.keyboard.up("Control");
    await expect
      .poll(async () => (await transform(page))[0])
      .toBeGreaterThan(s0);

    await box(page).dblclick({ position: { x: 40, y: 40 } });
    await expect
      .poll(async () => {
        const [s, x, y] = await transform(page);
        return [s, Math.round(x), Math.round(y)];
      })
      .toEqual([s0, Math.round(x0), 0]);
    await context.close();
  });

  it("uses the dark diagram in dark mode and locks page scrolling while open", async () => {
    const { context } = await newContext(browser);
    await context.addInitScript(() => localStorage.setItem("theme", "dark"));
    const { page } = await openPage(context, PATH);
    expect(
      await page.evaluate(() =>
        document.documentElement.classList.contains("dark"),
      ),
    ).toBe(true);

    const darkSvgId = await page
      .locator(".mermaid-dark svg")
      .first()
      .getAttribute("id");
    await open(page);
    expect(await target(page).locator("svg").getAttribute("id")).toBe(
      darkSvgId,
    );

    const y = await page.evaluate(() => window.scrollY);
    await page.mouse.move(8, 8);
    await page.mouse.wheel(0, 400);
    await page.waitForTimeout(200);
    expect(await page.evaluate(() => window.scrollY)).toBe(y);

    await page.keyboard.press("Escape");
    await expect.poll(() => modal(page).isVisible()).toBe(false);
    await page.mouse.wheel(0, 400);
    await expect
      .poll(() => page.evaluate(() => window.scrollY))
      .toBeGreaterThan(y);
    await context.close();
  });
});
