import crypto from "node:crypto";

/** Short, URL-safe random id for storage keys and element ids. */
export function createId(bytes = 9): string {
  return crypto.randomBytes(bytes).toString("base64url");
}
