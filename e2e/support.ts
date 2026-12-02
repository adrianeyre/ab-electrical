import { test as base, expect } from "@playwright/test";

/**
 * Playwright's `test`, with every request that leaves the site blocked (so
 * the tests need no network and never wait on a third party) and the
 * page's errors collected: a test fails if the page threw.
 */
export const test = base.extend<{ pageErrors: Error[] }>({
  pageErrors: [
    async ({ page }, use) => {
      const errors: Error[] = [];
      page.on("pageerror", (error) => errors.push(error));
      await page.route(
        (url) => url.hostname !== "127.0.0.1" && url.hostname !== "localhost",
        (route) => route.abort(),
      );
      await use(errors);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
