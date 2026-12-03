/**
 * Only same-site relative paths are allowed as post-login redirects
 * (prevents open redirects like ?next=//evil.com).
 */
export function safeNext(next: unknown): string | null {
  if (typeof next !== "string") return null;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return null;
  if (next.startsWith("/login") || next.startsWith("/register")) return null;
  return next;
}

export function homeFor(role: string | undefined): string {
  return role === "ADMIN" ? "/admin" : "/account";
}
