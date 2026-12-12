"use server";
import { cookies,headers } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import { retailCookie, retailEnabled, retailHash, retailIdentity, retailText, startRetailSession } from "@/lib/retail";
import { retailOrderScope } from "@/lib/retail-policy.mjs";
const page="/customer-portal";
const done=(reason:string,workspace=""):never=>redirect(page+"?"+new URLSearchParams({status:reason,...(workspace ? {workspace}: {})}).toString());

export async function customerAccess(f:FormData) {
  if(!retailEnabled()) redirect(page);
  const code=retailText(f,"code"),email=retailText(f,"email").toLowerCase();
  const password=String(f.get("password")??"");
  const submittedWorkspace=retailText(f,"workspace");
  const workspace=submittedWorkspace.length<=128 ? submittedWorkspace:"";
  const ip=(headers().get("x-forwarded-for")??"unknown").split(",")[0].trim();
  if(email.length>254 || !email || Buffer.byteLength(password)>72 || password.length<12 || (code && !/^[A-Za-z0-9_-]{43}$/.test(code))) return done("invalid",workspace);
  if(!checkRateLimit("retail-ip:"+ip,15,60000).ok || !checkRateLimit("retail-email:"+retailHash(email),8,60000).ok) return done("wait",workspace);
  if(code){
    const hash=retailHash(code);
    const customer=await prisma.retailCustomer.findFirst({where:{email,inviteHash:hash,inviteExpiresAt:{gt:new Date()},
      enabled:true,passwordHash:null,distributor:{customerWorkspaceEnabled:true}},select:{id:true}});
    if(!customer) return done("invalid",workspace);
    const passwordHash=await bcrypt.hash(password,12);
    const result=await prisma.retailCustomer.updateMany({where:{id:customer.id,inviteHash:hash,inviteExpiresAt:{gt:new Date()},
      enabled:true,passwordHash:null,distributor:{customerWorkspaceEnabled:true}},data:{passwordHash,inviteHash:null,inviteExpiresAt:null}});
    if(result.count!==1) return done("invalid",workspace);
    await startRetailSession(customer.id);
  } else {
    if(!workspace || workspace.length>128) return done("invalid",workspace);
    const customer=await prisma.retailCustomer.findFirst({where:{email,distributorId:workspace,enabled:true,
      distributor:{customerWorkspaceEnabled:true}},select:{id:true,passwordHash:true}});
    if(!customer?.passwordHash || !(await bcrypt.compare(password,customer.passwordHash))) return done("invalid",workspace);
    await startRetailSession(customer.id);
  }
  redirect(workspace ? page+"?workspace="+encodeURIComponent(workspace): page);
}
export async function customerLogout() {
  const identity=await retailIdentity();
  const token=cookies().get(retailCookie)?.value;
  if(token && retailEnabled()) await prisma.retailSession.deleteMany({where:{id:retailHash(token)}});
  cookies().set(retailCookie,"",{path:page,maxAge:0,httpOnly:true,sameSite:"lax",secure:process.env.NODE_ENV==="production"});
  redirect(identity ? page+"?workspace="+encodeURIComponent(identity.distributorId): page);
}
export async function submitCustomerRequest(f:FormData) {
  const identity=await retailIdentity();
  if(!identity) return done("invalid");
  const nonce=retailText(f,"nonce"), variantId=retailText(f,"variant");
  const qty=Number(retailText(f,"qty"));
  if(!/^[0-9a-f-]{36}$/.test(nonce)) return done("unavailable");
  const expected=retailText(f,"price");
  try {
    const submitted=await prisma.$transaction(async tx=>{
      const price=await tx.retailPrice.findUnique({where:{distributorId_variantId:{distributorId:identity.distributorId,variantId}}});
      if(!price || expected!==price.currency+":"+String(price.cents)) return false;
      const [customer,variant]=await Promise.all([
        tx.retailCustomer.findFirst({where:{id:identity.id,distributorId:identity.distributorId,enabled:true,distributor:{customerWorkspaceEnabled:true}},
          select:{id:true,distributorId:true,enabled:true,distributor:{select:{defaultCurrency:true,customerWorkspaceEnabled:true}}}}),
        tx.productVariant.findFirst({where:{id:variantId,isActive:true,product:{isActive:true}},include:{product:{select:{sku:true,name:true}}}}),
      ]);
      if(!customer || !variant) return false;
      const scope=retailOrderScope({...customer,currency:customer.distributor.defaultCurrency.toUpperCase(),
        workspaceEnabled:customer.distributor.customerWorkspaceEnabled},{...price,variantActive:true},qty);
      if(!scope) return false;
      await tx.retailRequest.create({data:{...scope,nonce,variantId,itemLabel:variant.product.sku+" · "+variant.product.name+" · "+variant.sizeLabel}});
      return true;
    },{isolationLevel:"Serializable"});
    if(!submitted) return done("unavailable");
  } catch(e) {
    if((e as {code?:string}).code==="P2002") return done("received");
    if((e as {code?:string}).code==="P2034") return done("unavailable");
    throw e;
  }
  return done("received");
}
