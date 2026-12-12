"use server";
import { prisma } from "@/lib/db";
import { retailDistributor, retailHash, retailText, retailToken } from "@/lib/retail";
import { parseRetailCents } from "@/lib/retail-policy.mjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

const page="/dashboard/customer-workspace";
export async function createCustomer(_previous:{message:string; code?:string}, f:FormData) {
  const d=await retailDistributor();
  if(!d) return {message:"Workspace is not enabled."};
  const email=retailText(f,"email").toLowerCase(),name=retailText(f,"name");
  if(!name || name.length>120 || email.length>254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return {message:"Enter a name and valid email."};
  const code=retailToken();
  try {
    await prisma.retailCustomer.create({data:{distributorId:d.id,email,name,inviteHash:retailHash(code),
      inviteExpiresAt:new Date(Date.now()+2*24*3600*1000)}});
  } catch(e) {
    if((e as {code?:string}).code==="P2002") return {message:"That account already exists in your workspace."};
    throw e;
  }
  revalidatePath(page);
  return {message:"Setup code expires in 48 hours. Share it privately with this customer. No email was sent.",code};
}
export async function setCustomerAccess(f:FormData) {
  const d=await retailDistributor();
  if(!d) return;
  const id=retailText(f,"id"),enabled=retailText(f,"enabled")==="true";
  await prisma.$transaction(async tx=>{
    const updated=await tx.retailCustomer.updateMany({where:{id,distributorId:d.id},data:{enabled}});
    if(updated.count && !enabled) await tx.retailSession.deleteMany({where:{customerId:id}});
  });
  revalidatePath(page);
}
export async function saveCustomerPrice(f:FormData) {
  const d=await retailDistributor();
  if(!d) return;
  const variantId=retailText(f,"variant"),cents=parseRetailCents(retailText(f,"amount"));
  if(!cents) redirect(page+"?notice=price");
  const variant=await prisma.productVariant.findFirst({where:{id:variantId,isActive:true,product:{isActive:true}},select:{id:true}});
  if(!variant) redirect(page+"?notice=price");
  const currency=d.defaultCurrency.toUpperCase();
  if(!/^(EUR|USD|INR|GBP|CAD|AUD|CHF|PLN|AED|NZD|SGD|HKD)$/.test(currency)) redirect(page+"?notice=currency");
  await prisma.retailPrice.upsert({where:{distributorId_variantId:{distributorId:d.id,variantId}},
    update:{cents,currency},create:{distributorId:d.id,variantId,cents,currency}});
  redirect(page+"?notice=saved");
}
export async function removeCustomerPrice(f:FormData) {
  const d=await retailDistributor();
  if(!d) return;
  await prisma.retailPrice.deleteMany({where:{distributorId:d.id,variantId:retailText(f,"variant")}});
  revalidatePath(page);
}
export async function publishCustomerAnnouncement(f:FormData) {
  const d=await retailDistributor();
  if(!d) return;
  const title=retailText(f,"title"),message=retailText(f,"message");
  if(!title || title.length>100 || !message || message.length>2000) redirect(page+"?notice=announcement");
  await prisma.retailAnnouncement.create({data:{distributorId:d.id,title,message}});
  redirect(page+"?notice=published");
}
export async function archiveCustomerAnnouncement(f:FormData) {
  const d=await retailDistributor();
  if(!d) return;
  await prisma.retailAnnouncement.updateMany({where:{id:retailText(f,"id"),distributorId:d.id},data:{active:false}});
  revalidatePath(page);
}
export async function updateCustomerRequest(f:FormData) {
  const d=await retailDistributor();
  if(!d) return;
  const status=retailText(f,"status");
  if(!["ACCEPTED","DECLINED"].includes(status)) return;
  await prisma.retailRequest.updateMany({where:{id:retailText(f,"id"),distributorId:d.id,status:"REQUESTED"},data:{status}});
  revalidatePath(page);
}
