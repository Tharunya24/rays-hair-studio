import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { readSession } from "@/lib/auth";
const fail = (message, status = 400) => NextResponse.json({ error: message }, { status });
async function owner() { const c = await cookies(); return readSession(c.get("rays_owner_session")?.value || ""); }
const models = { bookings: "appointment", orders: "order", services: "service", products: "product", staff: "staff", gallery: "galleryImage", testimonials: "testimonial", customers: "customer", payments: "payment" };
export async function GET(req, { params }) {
  if (!await owner()) return fail("Unauthorized", 401);
  try {
    const { path = [] } = await params; const key = path[0];
    if (key === "overview") {
      const [bookings, orders, customers, services, products, payments] = await Promise.all([prisma.appointment.count(), prisma.order.count(), prisma.customer.count(), prisma.service.count(), prisma.product.count(), prisma.payment.findMany({ where: { status: "PAID" }, select: { amount: true } })]);
      return NextResponse.json({ bookings, orders, customers, services, products, paidRevenue: payments.reduce((s, p) => s + Number(p.amount), 0) });
    }
    const model = models[key]; if (!model) return fail("Unknown dashboard section", 404);
    const where = key === "bookings" ? {} : key === "orders" ? {} : {};
    const data = await prisma[model].findMany({ where, orderBy: { createdAt: "desc" }, take: 200, ...(key === "bookings" ? { include: { customer: true, assignments: { include: { staff: true } } } } : {}), ...(key === "orders" ? { include: { customer: true, items: true, payments: true } } : {}), ...(key === "customers" ? { include: { appointments: true, orders: true } } : {}) });
    return NextResponse.json({ data });
  } catch (e) { console.error(e); return fail("Unable to load dashboard data", 500); }
}
export async function POST(req, { params }) {
  if (!await owner()) return fail("Unauthorized", 401);
  try {
    const { path = [] } = await params; const key = path[0]; const d = await req.json();
    if (key === "assignments") {
      const { appointmentId, staffId } = d;
      const appt = await prisma.appointment.findUnique({ where: { id: appointmentId } });
      const staff = await prisma.staff.findUnique({ where: { id: staffId } });
      if (!appt || !staff?.isActive) return fail("Appointment or active staff member not found", 404);
      if (!["PENDING", "CONFIRMED", "RESCHEDULED"].includes(appt.status)) return fail("Only active appointments can be assigned", 409);
      const slots = [];
      for (let t = appt.startAt.getTime(); t < appt.endAt.getTime(); t += 15 * 60 * 1000) slots.push({ slotKey: `${staffId}:${new Date(t).toISOString()}`, appointmentId, staffId });
      const assignment = await prisma.$transaction(async tx => {
        await tx.staffSlotLock.deleteMany({ where: { appointmentId } });
        const current = await tx.appointmentAssignment.findFirst({ where: { appointmentId, unassignedAt: null } });
        if (current) await tx.appointmentAssignment.update({ where: { id: current.id }, data: { unassignedAt: new Date() } });
        await tx.staffSlotLock.createMany({ data: slots });
        return tx.appointmentAssignment.create({ data: { appointmentId, staffId } });
      });
      return NextResponse.json(assignment, { status: 201 });
    }
    if (key === "services") {
      const category = await prisma.serviceCategory.findUnique({ where: { id: d.categoryId } });
      if (!category) return fail("Select a valid service category");
      return NextResponse.json(await prisma.service.create({ data: { categoryId: d.categoryId, name: String(d.name || "").trim(), description: d.description || null, imageUrl: d.imageUrl || null, price: d.price === "" || d.price == null ? undefined : String(d.price), durationMinutes: d.durationMinutes ? Number(d.durationMinutes) : null, isAvailable: d.isAvailable !== false, isActive: d.isActive !== false } }), { status: 201 });
    }
    if (key === "products") {
      const category = await prisma.productCategory.findUnique({ where: { id: d.categoryId } });
      if (!category) return fail("Select a valid product category");
      return NextResponse.json(await prisma.product.create({ data: { categoryId: d.categoryId, name: String(d.name || "").trim(), description: d.description || null, imageUrl: d.imageUrl || null, price: String(d.price), stock: Number(d.stock || 0), isActive: d.isActive !== false } }), { status: 201 });
    }
    if (key === "staff") return NextResponse.json(await prisma.staff.create({ data: { name: String(d.name || "").trim(), phone: d.phone, email: d.email || null, role: d.role || "Stylist", isActive: d.isActive !== false } }), { status: 201 });
    if (key === "gallery") return NextResponse.json(await prisma.galleryImage.create({ data: { title: d.title || null, category: d.category, imageUrl: d.imageUrl, altText: d.altText, isPublished: d.isPublished === true, sortOrder: Number(d.sortOrder || 0) } }), { status: 201 });
    if (key === "testimonials") return NextResponse.json(await prisma.testimonial.create({ data: { customerName: d.customerName, content: d.content, isApproved: false } }), { status: 201 });
    if (key === "settings") return NextResponse.json(await prisma.websiteSettings.upsert({ where: { key: d.key }, update: { value: String(d.value) }, create: { key: d.key, value: String(d.value) } }));
    if (key === "orders") {
      if (!d.name || !d.phone || !d.email || !Array.isArray(d.items) || !d.items.length) return fail("Customer details and at least one order item are required");
      const customer = await prisma.customer.upsert({ where: { email: String(d.email).toLowerCase() }, update: { name: d.name, phone: d.phone }, create: { name: d.name, email: String(d.email).toLowerCase(), phone: d.phone } });
      const order = await prisma.$transaction(async tx => {
        let total = 0; const items = [];
        for (const item of d.items) { const product = await tx.product.findUnique({ where: { id: item.productId } }); if (!product || !product.isActive || product.stock < Number(item.quantity)) throw new Error("PRODUCT_UNAVAILABLE"); const changed = await tx.product.updateMany({ where: { id: product.id, stock: { gte: Number(item.quantity) }, isActive: true }, data: { stock: { decrement: Number(item.quantity) } } }); if (changed.count !== 1) throw new Error("PRODUCT_UNAVAILABLE"); total += Number(product.price) * Number(item.quantity); items.push({ productId: product.id, quantity: Number(item.quantity), unitPrice: product.price, nameSnapshot: product.name }); }
        const method = d.paymentMethod || "PAY_AT_STUDIO";
        const created = await tx.order.create({ data: { reference: `RAY-ORD-${Date.now().toString(36).toUpperCase()}`, customerId: customer.id, totalAmount: total.toFixed(2), paymentMethod: method, status: "PENDING", items: { create: items } } });
        if (method !== "RAZORPAY") await tx.payment.create({ data: { orderId: created.id, amount: total.toFixed(2), currency: "INR", method, status: "PENDING" } });
        return created;
      });
      return NextResponse.json({ reference: order.reference }, { status: 201 });
    }
    return fail("Unsupported create operation", 404);
  } catch (e) { if (e?.code === "P2002") return fail("That appointment slot or staff assignment has just been taken", 409); if (e?.message === "PRODUCT_UNAVAILABLE") return fail("A product is unavailable or has insufficient stock", 409); console.error(e); return fail("Could not save this change", 500); }
}
export async function PATCH(req, { params }) {
  if (!await owner()) return fail("Unauthorized", 401);
  try {
    const { path = [] } = await params; const key = path[0]; const d = await req.json();
    if (key === "bookings") {
      const appt = await prisma.appointment.findUnique({ where: { id: d.id } }); if (!appt) return fail("Booking not found", 404);
      const data = {};
      if (["PENDING", "CONFIRMED", "REJECTED", "RESCHEDULED", "COMPLETED", "CANCELLED"].includes(d.status)) data.status = d.status;
      if (d.startAt) { const startAt = new Date(d.startAt); if (Number.isNaN(+startAt) || startAt <= new Date()) return fail("Choose a future appointment time"); const endAt = new Date(startAt.getTime() + (appt.endAt - appt.startAt)); const clash = await prisma.appointment.findFirst({ where: { id: { not: appt.id }, status: { in: ["PENDING", "CONFIRMED", "RESCHEDULED"] }, startAt: { lt: endAt }, endAt: { gt: startAt } } }); if (clash) return fail("That time overlaps another booking", 409); data.startAt = startAt; data.endAt = endAt; data.status = "RESCHEDULED"; }
      const reactivating = ["CANCELLED", "REJECTED"].includes(appt.status) && ["PENDING", "CONFIRMED", "RESCHEDULED"].includes(data.status);
      const reserveSlots = Boolean(data.startAt) || reactivating;
      const updated = await prisma.$transaction(async tx => {
        if (reserveSlots || ["CANCELLED", "REJECTED", "COMPLETED"].includes(data.status)) {
          await tx.appointmentSlot.deleteMany({ where: { appointmentId: d.id } });
          await tx.staffSlotLock.deleteMany({ where: { appointmentId: d.id } });
        }
        const result = await tx.appointment.update({ where: { id: d.id }, data });
        if (reserveSlots) {
          const start = data.startAt || appt.startAt; const end = data.endAt || appt.endAt; const slots = [];
          for (let t = start.getTime(); t < end.getTime(); t += 15 * 60 * 1000) slots.push({ slotKey: new Date(t).toISOString(), appointmentId: d.id });
          await tx.appointmentSlot.createMany({ data: slots });
          const activeAssignment = await tx.appointmentAssignment.findFirst({ where: { appointmentId: d.id, unassignedAt: null } });
          if (activeAssignment) {
            const staffLocks = [];
            for (let t = start.getTime(); t < end.getTime(); t += 15 * 60 * 1000) staffLocks.push({ slotKey: `${activeAssignment.staffId}:${new Date(t).toISOString()}`, appointmentId: d.id, staffId: activeAssignment.staffId });
            await tx.staffSlotLock.createMany({ data: staffLocks });
          }
        }
        if (["CANCELLED", "REJECTED", "COMPLETED"].includes(data.status)) await tx.appointmentAssignment.updateMany({ where: { appointmentId: d.id, unassignedAt: null }, data: { unassignedAt: new Date() } });
        return result;
      });
      return NextResponse.json(updated);
    }
    if (key === "orders") {
      if (!["PENDING", "CONFIRMED", "PROCESSING", "SHIPPED", "COMPLETED", "CANCELLED"].includes(d.status)) return fail("Invalid order status");
      const order = await prisma.$transaction(async tx => {
        const current = await tx.order.findUnique({ where: { id: d.id }, include: { items: true } }); if (!current) throw new Error("ORDER_NOT_FOUND");
        if (d.status === "CANCELLED" && current.status !== "CANCELLED") {
          for (const item of current.items) await tx.product.update({ where: { id: item.productId }, data: { stock: { increment: item.quantity } } });
          await tx.payment.updateMany({ where: { orderId: d.id, status: "PAID" }, data: { status: "REFUND_PENDING", refundStatus: "PENDING" } });
        }
        return tx.order.update({ where: { id: d.id }, data: { status: d.status } });
      });
      return NextResponse.json(order);
    }
    const model = models[key]; if (!model || !d.id) return fail("Invalid update request");
    const allowed = { services: ["name", "description", "imageUrl", "price", "durationMinutes", "isAvailable", "isActive", "categoryId"], products: ["name", "description", "imageUrl", "price", "stock", "isActive", "categoryId"], staff: ["name", "phone", "email", "role", "isActive"], gallery: ["title", "category", "imageUrl", "altText", "isPublished", "sortOrder"], testimonials: ["isApproved", "content", "customerName"] }[key];
    if (!allowed) return fail("Unsupported update operation", 404);
    const data = Object.fromEntries(allowed.filter(k => d[k] !== undefined).map(k => [k, ["price"].includes(k) && d[k] !== null ? String(d[k]) : d[k]]));
    return NextResponse.json(await prisma[model].update({ where: { id: d.id }, data }));
  } catch (e) { if (e?.code === "P2002") return fail("That appointment slot or staff assignment has just been taken", 409); console.error(e); return fail("Could not update this record", 500); }
}
export async function DELETE(req, { params }) {
  if (!await owner()) return fail("Unauthorized", 401);
  try { const { path = [] } = await params; const model = models[path[0]]; const id = new URL(req.url).searchParams.get("id"); if (!model || !id || !["services", "products", "staff", "gallery", "testimonials"].includes(path[0])) return fail("Invalid delete request"); await prisma[model].delete({ where: { id } }); return NextResponse.json({ ok: true }); }
  catch (e) { console.error(e); return fail("Could not delete this record", 500); }
}
