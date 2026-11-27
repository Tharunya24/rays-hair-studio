import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
export async function GET() {
  try { const products = await prisma.product.findMany({ where: { isActive: true, stock: { gt: 0 } }, orderBy: { createdAt: "desc" }, select: { id: true, name: true, description: true, imageUrl: true, price: true, stock: true } }); return NextResponse.json({ products: products.map(p => ({ ...p, price: Number(p.price) })) }); }
  catch { return NextResponse.json({ products: [] }); }
}
