/**
 * File storage with two drivers:
 *  - "supabase": Supabase Storage (production, free tier). Browsers upload
 *    directly with signed URLs — files never pass through a Vercel function.
 *  - "local": a .storage/ folder for development and tests. Signed upload URLs
 *    point at /api/uploads/local and carry an HMAC token.
 *
 * Buckets are private. Files are served through /api/files/... which checks
 * ownership / role before streaming bytes.
 */
import "@/lib/env-aliases";
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const BUCKETS = ["uploads", "proofs", "print-files"] as const;
export type Bucket = (typeof BUCKETS)[number];

export interface UploadTarget {
  url: string;
  method: "PUT";
  headers: Record<string, string>;
}

export interface StoredFile {
  data: Buffer;
  contentType: string;
}

interface Driver {
  name: "supabase" | "local";
  put(bucket: Bucket, key: string, data: Buffer | Uint8Array, contentType: string): Promise<void>;
  get(bucket: Bucket, key: string): Promise<StoredFile | null>;
  remove(bucket: Bucket, keys: string[]): Promise<void>;
  uploadTarget(bucket: Bucket, key: string, contentType: string, maxBytes: number): Promise<UploadTarget>;
  /**
   * Short-lived direct download URL (after the caller has checked permissions),
   * so large files skip Vercel's 4.5 MB response limit. null = stream instead.
   */
  signedDownloadUrl(bucket: Bucket, key: string, opts?: { seconds?: number; download?: string }): Promise<string | null>;
}

// ─── Local driver ───────────────────────────────────────────────────────────

const LOCAL_ROOT = path.join(process.cwd(), ".storage");

function localPath(bucket: Bucket, key: string): string {
  const full = path.resolve(LOCAL_ROOT, bucket, key);
  if (!full.startsWith(path.resolve(LOCAL_ROOT, bucket) + path.sep)) throw new Error("Invalid storage key");
  return full;
}

const MIME_BY_EXT: Record<string, string> = {
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp",
  ".svg": "image/svg+xml", ".pdf": "application/pdf", ".ai": "application/postscript",
  ".csv": "text/csv", ".zip": "application/zip",
};

export function mimeFor(key: string): string {
  return MIME_BY_EXT[path.extname(key).toLowerCase()] ?? "application/octet-stream";
}

function secret() {
  return process.env.AUTH_SECRET ?? "dev-secret";
}

export function signLocalToken(payload: { bucket: Bucket; key: string; contentType: string; maxBytes: number; exp: number }) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", secret()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifyLocalToken(token: string) {
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = crypto.createHmac("sha256", secret()).update(body).digest("base64url");
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  const payload = JSON.parse(Buffer.from(body, "base64url").toString()) as {
    bucket: Bucket; key: string; contentType: string; maxBytes: number; exp: number;
  };
  return payload.exp > Date.now() ? payload : null;
}

const localDriver: Driver = {
  name: "local",
  async put(bucket, key, data) {
    const file = localPath(bucket, key);
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, data);
  },
  async get(bucket, key) {
    try {
      return { data: await fs.readFile(localPath(bucket, key)), contentType: mimeFor(key) };
    } catch {
      return null;
    }
  },
  async remove(bucket, keys) {
    await Promise.all(keys.map((k) => fs.rm(localPath(bucket, k), { force: true })));
  },
  async uploadTarget(bucket, key, contentType, maxBytes) {
    const token = signLocalToken({ bucket, key, contentType, maxBytes, exp: Date.now() + 10 * 60_000 });
    return { url: `/api/uploads/local?token=${encodeURIComponent(token)}`, method: "PUT", headers: { "Content-Type": contentType } };
  },
  async signedDownloadUrl() {
    return null;
  },
};

// ─── Supabase driver ────────────────────────────────────────────────────────

let supabase: SupabaseClient | null = null;
function sb(): SupabaseClient {
  supabase ??= createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return supabase;
}

const supabaseDriver: Driver = {
  name: "supabase",
  async put(bucket, key, data, contentType) {
    const { error } = await sb().storage.from(bucket).upload(key, data, { contentType, upsert: true });
    if (error) throw error;
  },
  async get(bucket, key) {
    const { data, error } = await sb().storage.from(bucket).download(key);
    if (error || !data) return null;
    return { data: Buffer.from(await data.arrayBuffer()), contentType: data.type || mimeFor(key) };
  },
  async remove(bucket, keys) {
    if (keys.length) await sb().storage.from(bucket).remove(keys);
  },
  async uploadTarget(bucket, key, contentType) {
    // Size limits are enforced by the bucket's fileSizeLimit (see scripts/setup-storage.ts).
    const { data, error } = await sb().storage.from(bucket).createSignedUploadUrl(key, { upsert: true });
    if (error || !data) throw error ?? new Error("Could not create upload URL");
    return { url: data.signedUrl, method: "PUT", headers: { "Content-Type": contentType, "x-upsert": "true" } };
  },
  async signedDownloadUrl(bucket, key, opts) {
    const { data, error } = await sb().storage.from(bucket).createSignedUrl(key, opts?.seconds ?? 60, opts?.download ? { download: opts.download } : undefined);
    return error || !data ? null : data.signedUrl;
  },
};

export function storage(): Driver {
  return process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY ? supabaseDriver : localDriver;
}

/** Public-facing URL for a stored file (served through the permission-checked route). */
export function fileUrl(bucket: Bucket, key: string): string {
  return `/api/files/${bucket}/${key}`;
}

/** Parse "/api/files/<bucket>/<key>" back into parts (used by renderers / validators). */
export function parseFileUrl(url: string): { bucket: Bucket; key: string } | null {
  const m = /^\/api\/files\/(uploads|proofs|print-files)\/(.+)$/.exec(url);
  return m ? { bucket: m[1] as Bucket, key: m[2] } : null;
}

/** Safe file name for storage keys. */
export function safeFileName(name: string): string {
  const ext = path.extname(name).toLowerCase().replace(/[^.a-z0-9]/g, "");
  const base = path.basename(name, path.extname(name)).replace(/[^A-Za-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "file";
  return `${base}${ext}`;
}
