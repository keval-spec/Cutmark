import { productConfigSchema, type ProductConfig } from "@/lib/catalog/types";

/** Compact, URL-safe encoding of a configuration for deep links (designer, reorder). */
export function encodeConfig(config: ProductConfig): string {
  const json = JSON.stringify(config);
  const b64 = typeof window === "undefined" ? Buffer.from(json).toString("base64") : btoa(json);
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeConfig(value: string | null | undefined): ProductConfig | null {
  if (!value) return null;
  try {
    const b64 = value.replace(/-/g, "+").replace(/_/g, "/");
    const json = typeof window === "undefined" ? Buffer.from(b64, "base64").toString() : atob(b64);
    const parsed = productConfigSchema.safeParse(JSON.parse(json));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
