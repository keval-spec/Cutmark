import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/authz";
import { AccountNav } from "@/components/account/account-nav";

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/account");

  const [pendingProofs, unread] = await Promise.all([
    prisma.proof.count({ where: { status: "PENDING", orderItem: { order: { userId: user.id } } } }),
    prisma.notification.count({ where: { userId: user.id, readAt: null } }),
  ]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-12">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[230px_minmax(0,1fr)]">
        <aside className="min-w-0 lg:sticky lg:top-32 lg:self-start">
          <div className="mb-4 hidden rounded-2xl border border-border bg-surface p-4 lg:block">
            <p className="text-xs text-muted">Signed in as</p>
            <p className="truncate font-bold">{user.name}</p>
            <p className="truncate text-xs text-muted">{user.email}</p>
          </div>
          <AccountNav badges={{ "/account/proofs": pendingProofs, "/account/notifications": unread }} />
        </aside>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
