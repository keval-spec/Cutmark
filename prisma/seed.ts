import { PrismaClient } from "@prisma/client";
import { DEMO_PASSWORDS, DEMO_USERS, seedDemo } from "../src/lib/demo/seed";

const prisma = new PrismaClient();

async function main() {
  const result = await seedDemo(prisma);
  console.log("Seeded:", result);
  console.log(`Admin    → ${DEMO_USERS.admin.email} / ${DEMO_PASSWORDS.admin}`);
  console.log(`Customer → ${DEMO_USERS.customers[0].email} / ${DEMO_PASSWORDS.customer}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
