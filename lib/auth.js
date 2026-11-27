import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
const secret = () => {
  if (!process.env.AUTH_SECRET || process.env.AUTH_SECRET.length < 32) throw new Error("AUTH_SECRET must contain at least 32 characters");
  return new TextEncoder().encode(process.env.AUTH_SECRET);
};
export async function verifyOwner(email, password) {
  if (!process.env.OWNER_EMAIL || !process.env.OWNER_PASSWORD_HASH) return false;
  if (email.trim().toLowerCase() !== process.env.OWNER_EMAIL.trim().toLowerCase()) return false;
  return bcrypt.compare(password, process.env.OWNER_PASSWORD_HASH);
}
export async function createSession(email) {
  return new SignJWT({ email, role: "OWNER" }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("8h").sign(secret());
}
export async function readSession(token) {
  try { const { payload } = await jwtVerify(token, secret()); return payload.role === "OWNER" && payload.email === process.env.OWNER_EMAIL ? payload : null; }
  catch { return null; }
}
