// The page's behaviour in a real browser: theme, menu, dialogs (with the
// native showModal()), the contact form's checks and the map opt-in.
import { expect, test } from "./support.ts";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("has its title, one heading and this year in the footer", async ({
  page,
}) => {
  await expect(page).toHaveTitle(/A\. B\. Electrical/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.locator("#year")).toHaveText(
    String(new Date().getFullYear()),
  );
});

test("cycles the theme and keeps it across a reload", async ({ page }) => {
  const html = page.locator("html");
  const toggle = page.locator("#themeBtn");
  await toggle.click();
  await expect(html).toHaveAttribute("data-theme", "light");
  await toggle.click();
  await expect(html).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "dark");
  await page.locator("#themeBtn").click();
  await expect(html).not.toHaveAttribute("data-theme", /.*/);
});

test("acknowledges the cookie notice for good", async ({ page }) => {
  const banner = page.locator("#cookieBanner");
  await expect(banner).toBeVisible();
  await page.locator("#cookieAccept").click();
  await expect(banner).toBeHidden();
  await page.reload();
  await expect(banner).toBeHidden();
});

for (const [name, id] of [
  ["Accessibility", "a11yDialog"],
  ["Privacy policy", "privacyDialog"],
  ["Terms and conditions", "termsDialog"],
  ["Cookie policy", "cookieDialog"],
] as const) {
  test(`opens and closes the ${name} dialog`, async ({ page }) => {
    await page.locator("#cookieAccept").click();
    const opener = page
      .locator("footer")
      .getByRole("button", { name, exact: true })
      .or(page.locator("footer").getByRole("link", { name, exact: true }))
      .first();
    await opener.click();
    const dialog = page.locator(`#${id}`);
    await expect(dialog).toBeVisible();
    await expect(dialog).not.toHaveAttribute("data-fallback", /.*/);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();
  });
}

test("turns motion off from the Accessibility dialog", async ({ page }) => {
  await page.locator("#cookieAccept").click();
  await page.locator("[data-a11y-open]").first().click();
  await page.locator("#motionToggle").check({ force: true });
  await expect(page.locator("html")).toHaveAttribute("data-motion", "reduce");
  await expect(page.locator("#motionState")).toHaveText("On");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-motion", "reduce");
});

test("checks the contact form before composing an email", async ({ page }) => {
  await page.locator("#cookieAccept").click();
  const send = page.locator("#contactForm [type=submit]");
  await send.click();
  await expect(page.locator("#formErrors")).toHaveText(
    "There are 3 problems with this form. Please check the highlighted fields.",
  );
  await expect(page.locator("#name")).toBeFocused();
  await expect(page.locator("#email")).toHaveAttribute("aria-invalid", "true");

  await page.locator("#name").fill("Sam");
  await page.locator("#email").fill("sam@example");
  await page.locator("#message").fill("A new socket, please.");
  // From the keyboard: leaving the message field clears its error, which
  // moves the button between a mouse's press and release.
  await send.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#formErrors")).toHaveText(
    "There is 1 problem with this form. Please check the highlighted field.",
  );
  await expect(page.locator("#email")).toBeFocused();
});

test("loads the map only once it is enabled", async ({ page }) => {
  await page.locator("#cookieAccept").click();
  const frame = page.locator("#mapWrap iframe");
  await expect(frame).not.toHaveAttribute("src", /.*/);
  await page.locator("#enableMap").click();
  await expect(frame).toHaveAttribute("src", /google/);
  await expect(page.locator("#mapWrap")).toHaveClass(/consented/);
});

test("has no sideways scroll", async ({ page }) => {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test("opens and closes the menu on a phone", async ({ page, isMobile }) => {
  test.skip(!isMobile, "The menu button shows only on narrow screens.");
  await page.locator("#cookieAccept").click();
  const button = page.locator("#menuBtn");
  await button.click();
  await expect(page.locator("#mobilePanel")).toHaveClass(/open/);
  await expect(button).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect(page.locator("#mobilePanel")).not.toHaveClass(/open/);
  await expect(button).toBeFocused();
});
