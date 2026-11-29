import { defineConfig, devices } from "@playwright/test";

// Next.js allows one dev server per folder, so tests reuse the one from `npm run dev` if it is up.
// Every Gemini route is mocked in the tests, so a key in .env is never used.
const PORT = Number(process.env.PW_PORT ?? 3000);

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  use: { baseURL: `http://localhost:${PORT}`, acceptDownloads: true, trace: "retain-on-failure" },
  projects: [
    // Uses your installed Chrome. To use Playwright's own build instead: `npx playwright install chromium` and drop `channel`.
    { name: "phone", use: { ...devices["Desktop Chrome"], channel: "chrome", viewport: { width: 400, height: 860 } } },
  ],
  webServer: {
    command: `npx next dev -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
