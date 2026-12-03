import { Role } from "@prisma/client";
import { auth } from "@/auth";
import { errors } from "@/lib/api";

export interface SessionUser {
  id: string;
  role: Role;
  name?: string | null;
  email?: string | null;
}

/** Current user or null. Safe to call from server components. */
export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await auth();
  if (!session?.user?.id) return null;
  return {
    id: session.user.id,
    role: session.user.role,
    name: session.user.name,
    email: session.user.email,
  };
}

/** Throws 401 if not signed in. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw errors.unauthenticated();
  return user;
}

/** Throws 401 if not signed in, 403 if not an admin. */
export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role !== Role.ADMIN) throw errors.forbidden();
  return user;
}

export function isAdmin(user: Pick<SessionUser, "role"> | null | undefined): boolean {
  return user?.role === Role.ADMIN;
}

/**
 * Ownership check for customer-owned records (orders, designs, proofs).
 * Admins may access everything; customers only their own rows. Returns 404
 * (not 403) for other customers' data so ids cannot be probed.
 */
export function assertOwnerOrAdmin(user: SessionUser, ownerId: string, what = "Resource") {
  if (user.role === Role.ADMIN) return;
  if (user.id !== ownerId) throw errors.notFound(what);
}
