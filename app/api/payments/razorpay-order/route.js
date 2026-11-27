import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { razorpayClient } from "@/lib/razorpay";
import { z } from "zod";
export async function POST(req) {
  try {
    const p = z.object({ orderReference: z.string().min(5).max(40) }).safeParse(await req.json()); if (!p.success) return NextResponse.json({ error: "Invalid order reference." }, { status: 400 });
    const order = await prisma.order.findUnique({ where: { reference: p.data.orderReference } }); if (!order || order.paymentMethod !== "RAZORPAY") return NextResponse.json({ error: "Order not found or not configured for online payment." }, { status: 404 });
    const amountPaise = Math.round(Number(order.totalAmount) * 100); if (!Number.isSafeInteger(amountPaise) || amountPaise < 100) return NextResponse.json({ error: "Order total is invalid." }, { status: 400 });
    const gatewayOrder = await razorpayClient().orders.create({ amount: amountPaise, currency: "INR", receipt: order.reference });
    await prisma.payment.create({ data: { orderId: order.id, gatewayOrderId: gatewayOrder.id, amount: order.totalAmount, currency: "INR", method: "RAZORPAY", status: "CREATED" } });
    return NextResponse.json({ id: gatewayOrder.id, amount: gatewayOrder.amount, currency: gatewayOrder.currency, keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID });
  } catch (e) { console.error(e); return NextResponse.json({ error: "Payment setup unavailable." }, { status: 503 }); }
}
