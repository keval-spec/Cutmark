/**
 * Runs before `next build` on Vercel:
 *   1. resolve database / storage variables (incl. Supabase integration names)
 *   2. apply migrations
 *   3. create the private storage buckets
 *   4. load the demo data — only when the database has no users yet
 */
import "../src/lib/env-aliases";
import { execSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";
import { ensureBuckets } from "./setup-storage";
import { seedDemo } from "../src/lib/demo/seed";

const required = {
  DATABASE_URL: "DATABASE_URL or POSTGRES_PRISMA_URL (Supabase integration)",
  DIRECT_URL: "DIRECT_URL or POSTGRES_URL_NON_POOLING (Supabase integration)",
  AUTH_SECRET: "AUTH_SECRET (openssl rand -base64 32)",
  NEXT_PUBLIC_SUPABASE_URL: "NEXT_PUBLIC_SUPABASE_URL or SUPABASE_URL",
  SUPABASE_SERVICE_ROLE_KEY: "SUPABASE_SERVICE_ROLE_KEY or SUPABASE_SECRET_KEY",
};
const missing = Object.entries(required).filter(([k]) => !process.env[k]).map(([, v]) => v);
if (missing.length) {
  console.error(`\n✘ Missing environment variables in Vercel:\n  - ${missing.join("\n  - ")}\n`);
  process.exit(1);
}
const host = (u: string) => { try { return new URL(u).host; } catch { return "?"; } };
console.log(`Database (runtime): ${host(process.env.DATABASE_URL!)}  ·  migrations: ${host(process.env.DIRECT_URL!)}`);

execSync("npx prisma migrate deploy", { stdio: "inherit", env: process.env });
execSync("npx prisma generate", { stdio: "inherit", env: process.env });

(async () => {
  await ensureBuckets();
  const prisma = new PrismaClient({ datasourceUrl: process.env.DIRECT_URL });
  try {
    if ((await prisma.user.count()) === 0) {
      console.log("Empty database — loading demo data…");
      console.log("Seeded:", await seedDemo(prisma));
    } else {
      console.log("Database already has data — skipping demo seed.");
    }
  } finally {
    await prisma.$disconnect();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
