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

const banner = (page: Page) =>
  page.locator('[role="dialog"][aria-label="Cookie consent"]');
const consent = (page: Page) =>
  page.evaluate(() => localStorage.getItem("cookie-consent"));
const pageViews = (page: Page) =>
  page.evaluate(
    () =>
      (
        (window as unknown as { dataLayer: unknown[][] }).dataLayer ?? []
      ).filter((e) => e[0] === "event" && e[1] === "page_view").length,
  );

describe("cookie banner", () => {
  it("declining sets no cookies and is remembered", async () => {
    const { context, gtmRequests } = await newContext(browser);
    const { page, errors } = await openPage(context, PATH);

    await expect.poll(() => banner(page).isVisible()).toBe(true);
    await expect
      .poll(() => banner(page).getByRole("button", { name: "Accept" }).count())
      .toBe(1);
    await expect
      .poll(() => banner(page).getByRole("button", { name: "Decline" }).count())
      .toBe(1);
    expect(gtmRequests).toEqual([]);

    // The undecided banner follows the visitor across soft navigation
    await softNavigate(page, "/guide/deployment");
    await expect.poll(() => banner(page).isVisible()).toBe(true);

    await banner(page).getByRole("button", { name: "Decline" }).click();
    await expect.poll(() => banner(page).isVisible()).toBe(false);
    expect(await consent(page)).toBe("denied");

    await page.reload();
    await expect.poll(() => banner(page).isVisible()).toBe(false);
    expect(gtmRequests, "analytics must never load after declining").toEqual(
      [],
    );
    expect(errors).toEqual([]);
    await context.close();
  });

  it("accepting loads analytics, tracks page views and is remembered", async () => {
    const { context, gtmRequests } = await newContext(browser);
    const { page, errors } = await openPage(context, PATH);

    await banner(page).getByRole("button", { name: "Accept" }).click();
    await expect.poll(() => banner(page).isVisible()).toBe(false);
    expect(await consent(page)).toBe("granted");

    expect(gtmRequests).toHaveLength(1);
    expect(gtmRequests[0]).toContain("id=G-B42W3W5WP3");
    expect(
      await page.evaluate(() => {
        const w = window as unknown as {
          gtag?: unknown;
          dataLayer?: unknown[][];
        };
        return typeof w.gtag === "function" && Array.isArray(w.dataLayer);
      }),
    ).toBe(true);
    expect(
      await page.evaluate(() =>
        (
          window as unknown as {
            dataLayer: { 0: string; 2?: { anonymize_ip?: boolean } }[];
          }
        ).dataLayer.some(
          (e) => e[0] === "config" && e[2]?.anonymize_ip === true,
        ),
      ),
    ).toBe(true);

    // One page_view per soft navigation
    await softNavigate(page, "/guide/deployment");
    await expect.poll(() => pageViews(page)).toBe(1);
    await softNavigate(page, "/guide/configuration");
    await expect.poll(() => pageViews(page)).toBe(2);

    // A returning visitor who accepted gets analytics again, without the banner
    await page.reload();
    await expect.poll(() => banner(page).isVisible()).toBe(false);
    await expect.poll(() => gtmRequests.length).toBe(2);
    expect(errors).toEqual([]);
    await context.close();
  });
});
