import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
export async function GET(){try{const categories=await prisma.serviceCategory.findMany({where:{services:{some:{isActive:true}}},include:{services:{where:{isActive:true,isAvailable:true},select:{id:true,name:true,description:true,imageUrl:true,price:true,durationMinutes:true}}}});return NextResponse.json({categories:categories.map(c=>({...c,services:c.services.map(s=>({...s,price:s.price==null?null:Number(s.price)}))}))});}catch{return NextResponse.json({categories:[]});}}
