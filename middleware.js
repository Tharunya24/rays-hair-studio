import {NextResponse} from "next/server";import {jwtVerify} from "jose";
export async function middleware(req){const token=req.cookies.get("rays_owner_session")?.value;if(!token)return NextResponse.redirect(new URL("/admin",req.url));try{const {payload}=await jwtVerify(token,new TextEncoder().encode(process.env.AUTH_SECRET));if(payload.role!=="OWNER")throw new Error("forbidden");return NextResponse.next();}catch{return NextResponse.redirect(new URL("/admin",req.url));}}
export const config={matcher:["/admin/dashboard/:path*"]};
