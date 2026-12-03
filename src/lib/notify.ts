import { appUrl } from "@/lib/app-url";
/**
 * Notifications (PRD §13: order updates, proof status, completion alerts).
 * Always stored in-app; additionally emailed through Resend when RESEND_API_KEY
 * is configured (free tier). Email failures never break the main flow.
 */
import { prisma } from "@/lib/prisma";

export interface NotifyInput {
  type: string;
  title: string;
  body: string;
  link?: string;
}

async function sendEmail(to: string, subject: string, text: string, link?: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return false;
  const base = appUrl();
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM ?? "Cutmark <onboarding@resend.dev>",
        to,
        subject,
        text: `${text}${link ? `\n\nOpen: ${base}${link}` : ""}\n\n— Cutmark (demo)`,
      }),
      signal: AbortSignal.timeout(5000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function notify(userId: string, n: NotifyInput) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
  if (!user) return;
  const emailed = await sendEmail(user.email, n.title, n.body, n.link);
  await prisma.notification.create({
    data: { userId, ...n, emailedAt: emailed ? new Date() : null },
  });
}

/** Notify every active admin (new orders, proof decisions). */
export async function notifyAdmins(n: NotifyInput) {
  const admins = await prisma.user.findMany({ where: { role: "ADMIN", active: true }, select: { id: true } });
  await Promise.all(admins.map((a) => notify(a.id, n)));
}
