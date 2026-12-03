import { execSync } from "node:child_process";

// Push the Prisma schema to the (test) database before any suite runs. This is
// idempotent and works both locally (velocity_test) and in CI (service Postgres).
export default function setup() {
  execSync("npx prisma db push --skip-generate --accept-data-loss", {
    stdio: "inherit",
    env: process.env,
  });
}
