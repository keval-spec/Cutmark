import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { errors, handle, json } from "@/lib/api";
import { requireUser } from "@/lib/authz";
import { productConfigSchema, type DesignDocument, type ProductParams } from "@/lib/catalog/types";
import { validateConfig } from "@/lib/pricing";
import { getCart } from "@/lib/orders/cart";
import { MAX_CSV_ROWS } from "@/lib/storage/rules";
import { storage } from "@/lib/storage";

const addSchema = z.object({
  productId: z.string().min(1),
  designId: z.string().min(1),
  config: productConfigSchema,
  csv: z
    .object({
      key: z.string().max(300),
      rows: z.number().int().positive().max(MAX_CSV_ROWS),
      mapping: z.record(z.string(), z.string().max(100)),
    })
    .nullable()
    .optional(),
});

export async function GET() {
  return handle(async () => {
    const user = await requireUser();
    return json(await getCart(user.id));
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    const input = addSchema.parse(await req.json());

    const [product, design] = await Promise.all([
      prisma.product.findFirst({ where: { id: input.productId, active: true } }),
      prisma.design.findFirst({ where: { id: input.designId, userId: user.id } }),
    ]);
    if (!product) throw errors.badRequest("That product is not available.");
    if (!design || design.productId !== product.id) throw errors.badRequest("Save your design before adding it to the cart.");

    const issues = validateConfig(product.params as unknown as ProductParams, input.config);
    if (issues.length) throw errors.badRequest("Invalid configuration.", issues);

    if (input.csv) {
      if (!product.supportsCsv) throw errors.badRequest("This product does not support CSV merge.");
      if (!input.csv.key.startsWith(`${user.id}/csv/`)) throw errors.badRequest("Upload the CSV first.");
      if (input.csv.rows > input.config.quantity) throw errors.badRequest("Quantity must cover every CSV row.");
      const doc = design.data as unknown as DesignDocument | null;
      const keys = new Set((doc?.elements ?? []).flatMap((e) => (e.type === "text" && e.placeholderKey ? [e.placeholderKey] : [])));
      if (Object.keys(input.csv.mapping).some((k) => !keys.has(k))) throw errors.badRequest("CSV mapping refers to unknown fields.");
      if (!(await storage().get("uploads", input.csv.key))) throw errors.badRequest("CSV file not found — upload it again.");
    }

    const item = await prisma.cartItem.create({
      data: {
        userId: user.id,
        productId: product.id,
        designId: design.id,
        config: input.config as Prisma.InputJsonValue,
        quantity: input.config.quantity,
        csvPath: input.csv?.key ?? null,
        csvRows: input.csv?.rows ?? null,
        csvMapping: input.csv ? (input.csv.mapping as Prisma.InputJsonValue) : Prisma.JsonNull,
      },
    });
    return json({ item }, 201);
  });
}
