/**
 * One-time Supabase Storage setup: creates the private buckets with size and
 * type limits. Run after creating the Supabase project:
 *   npx tsx --env-file=.env scripts/setup-storage.ts
 */
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY first.");
  process.exit(1);
}
const sb = createClient(url, key, { auth: { persistSession: false } });

const buckets = [
  { id: "uploads", fileSizeLimit: 10 * 1024 * 1024 },
  { id: "proofs", fileSizeLimit: 10 * 1024 * 1024 },
  { id: "print-files", fileSizeLimit: 45 * 1024 * 1024 },
];

(async () => {
  for (const b of buckets) {
    const { error } = await sb.storage.createBucket(b.id, { public: false, fileSizeLimit: b.fileSizeLimit });
    if (error && !/already exists/i.test(error.message)) throw error;
    if (error) await sb.storage.updateBucket(b.id, { public: false, fileSizeLimit: b.fileSizeLimit });
    console.log(`✓ bucket ${b.id} (private, ≤ ${b.fileSizeLimit / 1024 / 1024} MB)`);
  }
})();
