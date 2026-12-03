-- AlterTable
ALTER TABLE "cart_items" ADD COLUMN     "csvMapping" JSONB;

-- AlterTable
ALTER TABLE "order_items" ADD COLUMN     "csvMapping" JSONB;
