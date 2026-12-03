/** Shared helpers for route-handler integration tests (real Postgres, mocked session). */
import type { Role } from "@prisma/client";

export const authState = {
  session: null as null | { user: { id: string; role: Role; name?: string; email?: string } },
};

export function signInAs(user: { id: string; role: Role; name?: string; email?: string } | null) {
  authState.session = user ? { user: { ...user } } : null;
}

export function req(url: string, init?: RequestInit & { json?: unknown }) {
  const { json, ...rest } = init ?? {};
  return new Request(`http://localhost${url}`, {
    ...rest,
    headers: { "Content-Type": "application/json", "x-forwarded-for": `10.0.0.${Math.floor(Math.random() * 250)}`, ...(rest.headers ?? {}) },
    body: json !== undefined ? JSON.stringify(json) : rest.body,
  }) as never;
}

export function ctx<T extends Record<string, string>>(params: T) {
  return { params: Promise.resolve(params) } as never;
}
