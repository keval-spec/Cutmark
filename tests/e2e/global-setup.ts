import { execSync } from "node:child_process";

/** Sync the schema (non-destructive) and reseed demo data in the dedicated E2E database. */
export default function globalSetup() {
  const url = process.env.E2E_DATABASE_URL ?? "postgresql://cutmark:cutmark@localhost:5434/cutmark_e2e?schema=public";
  const env = { ...process.env, DATABASE_URL: url, DIRECT_URL: url };
  execSync("npx prisma db push --skip-generate", { stdio: "inherit", env });
  execSync("npx tsx prisma/seed.ts", { stdio: "inherit", env });
}
