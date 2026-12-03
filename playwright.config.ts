import { defineConfig, devices } from "@playwright/test";

const PORT = 3210;
const BASE_URL = `http://localhost:${PORT}`;

// E2E runs against a real build + a dedicated database. CI provides
// E2E_DATABASE_URL; locally it defaults to the cutmark_e2e database (docker compose).
const DATABASE_URL =
  process.env.E2E_DATABASE_URL ??
  "postgresql://cutmark:cutmark@localhost:5434/cutmark_e2e?schema=public";

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 30_000,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? "line" : "list",
  globalSetup: "./tests/e2e/global-setup.ts",
  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        // Locally you can point at an installed Chrome instead of downloading one.
        ...(process.env.CHROME_PATH ? { launchOptions: { executablePath: process.env.CHROME_PATH } } : {}),
      },
    },
  ],
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      DATABASE_URL,
      DIRECT_URL: DATABASE_URL,
      AUTH_SECRET: process.env.AUTH_SECRET ?? "e2e-secret",
      AUTH_TRUST_HOST: "true",
    },
  },
});
