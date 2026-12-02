// WCAG 2.2 Level AA, as axe-core checks it in a real browser (so contrast
// and target sizes are measured against the real layout): the page in the
// light and dark themes, and each dialog open.
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";

import { expect, test } from "./support.ts";

const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function violations(page: Page, include?: string) {
  const builder = new AxeBuilder({ page }).withTags(tags);
  const { violations } = await (
    include === undefined ? builder : builder.include(include)
  ).analyze();
  return violations.map(({ id, help, nodes }) => ({
    id,
    help,
    targets: nodes.map((node) => node.target.join(" ")),
  }));
}

for (const scheme of ["light", "dark"] as const) {
  test.describe(`${scheme} theme`, () => {
    test.use({ colorScheme: scheme, reducedMotion: "reduce" });

    test.beforeEach(async ({ page }) => {
      await page.goto("/");
      await page.locator("#cookieAccept").click();
    });

    test("the page", async ({ page }) => {
      expect(await violations(page)).toEqual([]);
    });

    test("the cookie notice", async ({ page }) => {
      await page.evaluate(() => {
        localStorage.clear();
      });
      await page.reload();
      await expect(page.locator("#cookieBanner")).toBeVisible();
      expect(await violations(page, "#cookieBanner")).toEqual([]);
    });

    for (const [key, id] of [
      ["cookie", "cookieDialog"],
      ["a11y", "a11yDialog"],
      ["privacy", "privacyDialog"],
      ["terms", "termsDialog"],
    ] as const) {
      test(`the ${key} dialog`, async ({ page }) => {
        await page.locator(`[data-${key}-open]`).first().click();
        await expect(page.locator(`#${id}`)).toBeVisible();
        expect(await violations(page, `#${id}`)).toEqual([]);
      });
    }
  });
}
