import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { orderSchema } from "@/lib/validation";
import crypto from "crypto";
export async function POST(req) {
  try {
    const p = orderSchema.safeParse(await req.json()); if (!p.success) return NextResponse.json({ error: "Invalid order details." }, { status: 400 });
    const d = p.data; const customer = await prisma.customer.upsert({ where: { email: d.email.toLowerCase() }, update: { name: d.name, phone: d.phone }, create: { name: d.name, email: d.email.toLowerCase(), phone: d.phone } });
    const reference = `RAY-ORD-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
    const order = await prisma.$transaction(async tx => {
      let total = 0; const items = [];
      for (const item of d.items) {
        const product = await tx.product.findUnique({ where: { id: item.productId } });
        if (!product || !product.isActive || product.stock < item.quantity) throw new Error("PRODUCT_UNAVAILABLE");
        const changed = await tx.product.updateMany({ where: { id: product.id, stock: { gte: item.quantity }, isActive: true }, data: { stock: { decrement: item.quantity } } });
        if (changed.count !== 1) throw new Error("PRODUCT_UNAVAILABLE");
        total += Number(product.price) * item.quantity; items.push({ productId: product.id, quantity: item.quantity, unitPrice: product.price, nameSnapshot: product.name });
      }
      const created = await tx.order.create({ data: { reference, customerId: customer.id, totalAmount: total.toFixed(2), paymentMethod: d.paymentMethod, status: "PENDING", items: { create: items } } });
      if (d.paymentMethod === "PAY_AT_STUDIO") await tx.payment.create({ data: { orderId: created.id, amount: total.toFixed(2), currency: "INR", method: "PAY_AT_STUDIO", status: "PENDING" } });
      return created;
    });
    return NextResponse.json({ reference: order.reference, totalAmount: Number(order.totalAmount), paymentMethod: d.paymentMethod }, { status: 201 });
  } catch (e) { if (e.message === "PRODUCT_UNAVAILABLE") return NextResponse.json({ error: "A selected product is unavailable or out of stock. Refresh the catalogue and try again." }, { status: 409 }); console.error(e); return NextResponse.json({ error: "Order service is unavailable. Please try again or contact the studio." }, { status: 503 }); }
}
