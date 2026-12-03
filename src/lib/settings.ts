import { prisma } from "@/lib/prisma";

/** Business settings singleton (created on first read if missing). */
export async function getSettings() {
  return prisma.setting.upsert({
    where: { id: "singleton" },
    update: {},
    create: { id: "singleton" },
  });
}
