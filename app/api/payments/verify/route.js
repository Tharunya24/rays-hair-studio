import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { verifyRazorpaySignature } from "@/lib/razorpay";
import { z } from "zod";
export async function POST(req) {
  try {
    const p = z.object({ razorpay_order_id: z.string(), razorpay_payment_id: z.string(), razorpay_signature: z.string() }).safeParse(await req.json()); if (!p.success) return NextResponse.json({ verified: false }, { status: 400 });
    const payment = await prisma.payment.findUnique({ where: { gatewayOrderId: p.data.razorpay_order_id } }); if (!payment) return NextResponse.json({ verified: false, error: "Payment order not found." }, { status: 404 });
    const ok = verifyRazorpaySignature(p.data.razorpay_order_id, p.data.razorpay_payment_id, p.data.razorpay_signature); if (!ok) return NextResponse.json({ verified: false }, { status: 400 });
    await prisma.payment.update({ where: { id: payment.id }, data: { transactionId: p.data.razorpay_payment_id, status: "PAID" } });
    if (payment.orderId) await prisma.order.update({ where: { id: payment.orderId }, data: { status: "CONFIRMED" } });
    return NextResponse.json({ verified: true });
  } catch (e) { console.error(e); return NextResponse.json({ verified: false }, { status: 500 }); }
}
