import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { bookingSchema } from "@/lib/validation";
import crypto from "crypto";
export const runtime = "nodejs";
export async function POST(req) {
  try {
    const parsed = bookingSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "Please check the booking details." }, { status: 400 });
    const d = parsed.data;
    const start = new Date(`${d.date}T${d.time}:00+05:30`);
    if (Number.isNaN(start.getTime()) || start <= new Date() || start.getMinutes() % 15 !== 0) return NextResponse.json({ error: "Choose a future time in 15-minute increments." }, { status: 400 });
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    const conflict = await prisma.appointment.findFirst({ where: { status: { in: ["PENDING", "CONFIRMED", "RESCHEDULED"] }, startAt: { lt: end }, endAt: { gt: start } } });
    if (conflict) return NextResponse.json({ error: "That requested time is already reserved. Please choose another time." }, { status: 409 });
    const customer = await prisma.customer.upsert({ where: { email: d.email.toLowerCase() }, update: { name: d.name, phone: d.phone }, create: { name: d.name, email: d.email.toLowerCase(), phone: d.phone } });
    const reference = `RAY-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
    const slots = Array.from({ length: 4 }, (_, i) => ({ slotKey: new Date(start.getTime() + i * 15 * 60 * 1000).toISOString() }));
    await prisma.$transaction(async tx => {
      const appointment = await tx.appointment.create({ data: { reference, customerId: customer.id, startAt: start, endAt: end, status: "PENDING", notes: `Requested service: ${d.service}${d.notes ? `\n${d.notes}` : ""}` } });
      await tx.appointmentSlot.createMany({ data: slots.map(s => ({ ...s, appointmentId: appointment.id })) });
    });
    return NextResponse.json({ reference, status: "PENDING" }, { status: 201 });
  } catch (e) { if (e?.code === "P2002") return NextResponse.json({ error: "That requested time has just been reserved. Please choose another time." }, { status: 409 }); console.error(e); return NextResponse.json({ error: "Booking service is unavailable. Check your MongoDB Atlas connection or contact the studio." }, { status: 503 }); }
}
