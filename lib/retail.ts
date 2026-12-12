import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getServerSession } from "@/lib/serverSession";

export const retailCookie = "cz_retail_session";
export const retailEnabled = () => process.env.CUSTOMER_WORKSPACES_ENABLED === "true";
export const retailHash = (raw: string) => createHash("sha256").update(raw).digest("hex");
export const retailToken = () => randomBytes(32).toString("base64url");
export const retailText = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
export async function requireRetailAdmin() {
  if (!retailEnabled()) redirect("/admin");
  const session = await getServerSession();
  if (session?.role !== "ADMIN") redirect("/login");
  const user = await prisma.user.findUnique({where:{id:session.userId},select:{role:true}});
  if (user?.role !== "ADMIN") redirect("/login");
}
export async function retailDistributor() {
  if (!retailEnabled()) return null;
  const session = await getServerSession();
  if (session?.role !== "DISTRIBUTOR") return null;
  return prisma.distributor.findFirst({where:{userId:session.userId,customerWorkspaceEnabled:true,user:{role:"DISTRIBUTOR"}},
    select:{id:true,name:true,defaultCurrency:true}});
}
export async function retailIdentity() {
  if (!retailEnabled()) return null;
  const token=cookies().get(retailCookie)?.value;
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const session=await prisma.retailSession.findUnique({where:{id:retailHash(token)},include:{customer:{include:{
    distributor:{select:{name:true,defaultCurrency:true,customerWorkspaceEnabled:true}}
  }}}});
  if (!session || session.expiresAt<=new Date() || !session.customer.enabled ||
      !session.customer.distributor.customerWorkspaceEnabled) return null;
  return session.customer;
}
export async function startRetailSession(customerId:string) {
  const token=retailToken(), maxAge=60*60*24;
  const previous=cookies().get(retailCookie)?.value;
  if(previous) await prisma.retailSession.deleteMany({where:{id:retailHash(previous)}});
  await prisma.retailSession.create({data:{id:retailHash(token),customerId,expiresAt:new Date(Date.now()+maxAge*1000)}});
  cookies().set(retailCookie,token,{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/customer-portal",maxAge});
}
