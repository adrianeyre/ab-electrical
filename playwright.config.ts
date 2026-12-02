import { defineConfig, devices } from "@playwright/test";

// The end-to-end tests: the built site (dist/, from `pnpm build`; `pnpm e2e`
// builds it first) served by scripts/serve.ts, in Chromium at desktop and
// phone sizes. Requests that leave the site (Google Fonts, the map) are
// blocked in e2e/support.ts, so the tests need no network.
const ci = process.env["CI"] !== undefined && process.env["CI"] !== "";
const port = 4173;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: ci,
  retries: ci ? 1 : 0,
  ...(ci ? { workers: 2 } : {}),
  timeout: 30_000,
  reporter: ci
    ? [["github"], ["list"], ["html", { open: "never" }]]
    : [["list"], ["html", { open: "never" }]],
  outputDir: "test-results",
  use: {
    baseURL: `http://127.0.0.1:${String(port)}`,
    // Kept for every failed test, and uploaded by CI.
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "node scripts/serve.ts",
    url: `http://127.0.0.1:${String(port)}`,
    env: { PORT: String(port) },
    reuseExistingServer: !ci,
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    {
      name: "mobile",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 375, height: 812 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
});
