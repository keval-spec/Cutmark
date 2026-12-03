import type { Metadata } from "next";
import Link from "next/link";
import { Bell } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/authz";
import { MarkAllRead } from "@/components/account/design-card-actions";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Notifications" };

const fmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export default async function NotificationsPage() {
  const user = await requireUser();
  const items = await prisma.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 100 });
  const unread = items.filter((n) => !n.readAt).length;

  return (
    <div>
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Notifications</h1>
          <p className="mt-1 text-muted">Order updates, proof status and completion alerts.{process.env.RESEND_API_KEY ? " Also sent by email." : ""}</p>
        </div>
        {unread > 0 && <MarkAllRead />}
      </div>
      {items.length === 0 ? (
        <p className="mat mt-8 rounded-3xl px-6 py-12 text-center text-muted">Nothing yet.</p>
      ) : (
        <ul className="mt-6 divide-y divide-border overflow-hidden rounded-3xl border border-border bg-surface">
          {items.map((n) => {
            const body = (
              <div className={cn("flex gap-3 px-5 py-4", !n.readAt && "bg-accent-soft/30")}>
                <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", n.readAt ? "bg-transparent" : "bg-accent")} />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{n.title}</p>
                  <p className="text-sm text-muted">{n.body}</p>
                </div>
                <span className="shrink-0 text-xs text-muted">{fmt.format(n.createdAt)}</span>
              </div>
            );
            return <li key={n.id}>{n.link ? <Link href={n.link} className="block hover:bg-surface-2/60">{body}</Link> : body}</li>;
          })}
        </ul>
      )}
      <p className="mt-4 flex items-center gap-1.5 text-xs text-muted"><Bell className="h-3.5 w-3.5" /> Showing the latest 100.</p>
    </div>
  );
}
