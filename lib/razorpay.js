import Razorpay from "razorpay";
import crypto from "crypto";
export function razorpayClient(){
  if(!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET || !process.env.RAZORPAY_KEY_ID.startsWith("rzp_test_")) throw new Error("Razorpay TEST MODE credentials (rzp_test_...) are required");
  return new Razorpay({key_id:process.env.RAZORPAY_KEY_ID,key_secret:process.env.RAZORPAY_KEY_SECRET});
}
export function verifyRazorpaySignature(orderId,paymentId,signature){
  const expected=crypto.createHmac("sha256",process.env.RAZORPAY_KEY_SECRET).update(`${orderId}|${paymentId}`).digest("hex");
  const a = Buffer.from(expected); const b = Buffer.from(signature || "");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
