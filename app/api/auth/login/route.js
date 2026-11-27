import { NextResponse } from "next/server";
import { verifyOwner, createSession } from "@/lib/auth";
import { z } from "zod";
const attempts = new Map();
export async function POST(req) {
  const ip = (req.headers.get("x-forwarded-for") || "unknown").split(",")[0].trim();
  const now = Date.now(); const current = attempts.get(ip) || { count: 0, resetAt: now + 15 * 60 * 1000 };
  if (current.resetAt < now) { current.count = 0; current.resetAt = now + 15 * 60 * 1000; }
  if (current.count >= 5) return NextResponse.json({ error: "Too many sign-in attempts. Please wait 15 minutes." }, { status: 429 });
  try {
    const p = z.object({ email: z.string().email().max(150), password: z.string().min(8).max(200) }).safeParse(await req.json());
    if (!p.success) return NextResponse.json({ error: "Invalid credentials." }, { status: 400 });
    if (!await verifyOwner(p.data.email, p.data.password)) { current.count += 1; attempts.set(ip, current); return NextResponse.json({ error: "Invalid credentials." }, { status: 401 }); }
    attempts.delete(ip);
    const token = await createSession(p.data.email.trim().toLowerCase()); const res = NextResponse.json({ ok: true });
    res.cookies.set("rays_owner_session", token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 8 }); return res;
  } catch (e) { console.error(e); return NextResponse.json({ error: "Unable to sign in. Check AUTH_SECRET configuration." }, { status: 500 }); }
}
