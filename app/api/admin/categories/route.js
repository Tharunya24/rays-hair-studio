import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { readSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
export async function GET(){const c=await cookies();if(!await readSession(c.get("rays_owner_session")?.value||""))return NextResponse.json({error:"Unauthorized"},{status:401});try{const [services,products]=await Promise.all([prisma.serviceCategory.findMany(),prisma.productCategory.findMany()]);return NextResponse.json({services,products});}catch{return NextResponse.json({error:"Unable to load categories"},{status:500});}}
