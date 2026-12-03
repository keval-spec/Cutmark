import { cache } from "react";
import { prisma } from "@/lib/prisma";

/** Lightweight division → product list for navigation menus. */
export const getNav = cache(async () =>
  prisma.division.findMany({
    where: { active: true },
    orderBy: { sortOrder: "asc" },
    select: {
      slug: true,
      name: true,
      tagline: true,
      accent: true,
      products: {
        where: { active: true },
        orderBy: { sortOrder: "asc" },
        select: { slug: true, name: true },
      },
    },
  }),
);

export type NavDivision = Awaited<ReturnType<typeof getNav>>[number];
