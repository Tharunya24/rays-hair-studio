import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
const categories = ["Hair Extensions", "Bridal Hairstyles", "Hair Styling", "Hair Treatments", "Other Salon Services"];
async function main() {
  for (const name of categories) await prisma.serviceCategory.upsert({ where: { name }, update: {}, create: { name } });
  await prisma.productCategory.upsert({ where: { name: "Hair Extensions" }, update: {}, create: { name: "Hair Extensions" } });
  if (process.env.OWNER_EMAIL && process.env.OWNER_PASSWORD_HASH) await prisma.owner.upsert({ where: { email: process.env.OWNER_EMAIL.toLowerCase() }, update: { passwordHash: process.env.OWNER_PASSWORD_HASH }, create: { email: process.env.OWNER_EMAIL.toLowerCase(), passwordHash: process.env.OWNER_PASSWORD_HASH, name: "Studio Owner" } });
  console.log("Seeded editable service and product categories (no invented prices or products).");
}
main().catch(e => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
