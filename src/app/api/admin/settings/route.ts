import { z } from "zod";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { handle, json } from "@/lib/api";
import { requireAdmin } from "@/lib/authz";
import { getSettings } from "@/lib/settings";

const schema = z.object({
  taxRateBps: z.number().int().min(0).max(5000),
  deliveryFee: z.number().int().min(0).max(1_000_000),
  freeDeliveryOver: z.number().int().min(0).max(100_000_000),
});

export async function PATCH(req: Request) {
  return handle(async () => {
    await requireAdmin();
    const input = schema.parse(await req.json());
    await getSettings();
    const settings = await prisma.setting.update({ where: { id: "singleton" }, data: input });
    revalidatePath("/", "layout");
    return json({ settings });
  });
}
