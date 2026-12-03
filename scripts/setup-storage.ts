/**
 * Supabase Storage setup: creates the private buckets with size limits.
 * Idempotent. Runs automatically on Vercel deploys (scripts/vercel-deploy.ts);
 * to run by hand: npx tsx --env-file=.env scripts/setup-storage.ts
 */
import "../src/lib/env-aliases";
import { createClient } from "@supabase/supabase-js";
import { pathToFileURL } from "node:url";

const buckets = [
  { id: "uploads", fileSizeLimit: 10 * 1024 * 1024 },
  { id: "proofs", fileSizeLimit: 10 * 1024 * 1024 },
  { id: "print-files", fileSizeLimit: 45 * 1024 * 1024 },
];

export async function ensureBuckets() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or connect the Supabase integration).");
  const sb = createClient(url, key, { auth: { persistSession: false } });
  for (const b of buckets) {
    const { error } = await sb.storage.createBucket(b.id, { public: false, fileSizeLimit: b.fileSizeLimit });
    if (error && !/already exists/i.test(error.message)) throw error;
    if (error) {
      const upd = await sb.storage.updateBucket(b.id, { public: false, fileSizeLimit: b.fileSizeLimit });
      if (upd.error) throw upd.error;
    }
    console.log(`✓ bucket ${b.id} (private, ≤ ${b.fileSizeLimit / 1024 / 1024} MB)`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  ensureBuckets().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
