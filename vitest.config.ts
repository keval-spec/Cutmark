import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";
import dotenv from "dotenv";
import path from "node:path";

// In CI, DATABASE_URL is injected as an env var. Locally, load .env.test.
if (!process.env.DATABASE_URL) {
  dotenv.config({ path: path.resolve(__dirname, ".env.test") });
}
process.env.DIRECT_URL ??= process.env.DATABASE_URL;
if (!process.env.AUTH_SECRET) process.env.AUTH_SECRET = "test-secret";

export default defineConfig({
  plugins: [tsconfigPaths()],
  resolve: {
    // "server-only" throws outside a React Server environment; stub it for tests.
    alias: { "server-only": path.resolve(__dirname, "tests/stubs/empty.ts") },
  },
  test: {
    environment: "node",
    globals: true,
    globalSetup: ["./tests/global-setup.ts"],
    include: ["src/**/*.test.ts", "tests/**/*.test.ts"],
    // DB-backed suites share one Postgres — run files serially to avoid races.
    pool: "forks",
    fileParallelism: false,
  },
});
