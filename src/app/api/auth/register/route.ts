import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { errors, handle, json } from "@/lib/api";
import { hashPassword } from "@/lib/password";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { registerSchema } from "@/lib/validation";

/** Public sign-up. Always creates a CUSTOMER — roles can only be raised by an admin. */
export async function POST(req: Request) {
  return handle(async () => {
    const limit = rateLimit(`register:${clientIp(req)}`, 5, 10 * 60_000);
    if (!limit.ok) throw errors.rateLimited("Too many sign-ups from this network. Try again in a few minutes.");

    const input = registerSchema.parse(await req.json());
    try {
      const user = await prisma.user.create({
        data: {
          name: input.name,
          email: input.email,
          passwordHash: await hashPassword(input.password),
          company: input.company || null,
          phone: input.phone || null,
          role: "CUSTOMER",
          notifications: {
            create: {
              type: "WELCOME",
              title: "Welcome to Cutmark",
              body: "Configure a product, design it in your browser and approve a proof — we take it from there.",
              link: "/products",
            },
          },
        },
        select: { id: true, email: true },
      });
      return json({ user }, 201);
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        throw errors.conflict("An account with this email already exists. Try signing in.");
      }
      throw err;
    }
  });
}
