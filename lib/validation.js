import { z } from "zod";
export const bookingSchema = z.object({
  name: z.string().trim().min(2).max(100), phone: z.string().trim().min(8).max(20),
  email: z.string().trim().email().max(150), service: z.string().trim().min(2).max(100),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), time: z.string().regex(/^\d{2}:\d{2}$/),
  notes: z.string().max(1000).optional().default("")
});
export const orderSchema = z.object({
  name: z.string().trim().min(2).max(100), phone: z.string().trim().min(8).max(20), email: z.string().trim().email(),
  items: z.array(z.object({ productId: z.string().regex(/^[a-f\d]{24}$/i), quantity: z.number().int().min(1).max(20) })).min(1).max(30),
  paymentMethod: z.enum(["PAY_AT_STUDIO", "RAZORPAY"])
});
