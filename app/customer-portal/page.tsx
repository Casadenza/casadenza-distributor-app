import { randomUUID } from "node:crypto";
import { Megaphone, Package, Store } from "lucide-react";
import { prisma } from "@/lib/db";
import { retailEnabled, retailIdentity } from "@/lib/retail";
import { customerAccess, customerLogout, submitCustomerRequest } from "./actions";
export const dynamic="force-dynamic";
const card="space-y-4 rounded-2xl border border-[#c7cdc8] bg-white p-5";
const control="rounded-lg border border-[#c7cdc8] px-3 py-2";
const button="rounded-lg bg-[#525440] px-4 py-2 text-white";
export default async function CustomerPortal({searchParams}:{searchParams:{status?:string;workspace?:string}}) {
  const customer=await retailIdentity();
  const messages:Record<string,string>={invalid:"Sign-in details weren’t accepted.",wait:"Too many attempts. Try again in a minute.",
    unavailable:"The price or availability changed, or the quantity wasn’t valid. Please check and try again.",received:"Your distributor received your request."};
  const message=searchParams.status && Object.prototype.hasOwnProperty.call(messages,searchParams.status)?messages[searchParams.status]:null;
  const workspace=typeof searchParams.workspace==="string" && searchParams.workspace.length<=128 ? searchParams.workspace:"";
  if(!retailEnabled()) return <main className="p-6">The customer portal is not enabled.</main>;
  if(!customer) return <main className="mx-auto max-w-lg space-y-4 p-5">
    <header className="rounded-2xl bg-[#111111] p-6 text-[#f2ede8]"><Store aria-hidden/><h1 className="font-serif text-3xl">Customer Portal</h1><p>Sign in to see your distributor’s prices and orders.</p></header>
    {message && <p role="status">{message}</p>}
    <form action={customerAccess} className={card}>
      <label className="block">Email<input className={control+" block w-full"} name="email" type="email" autoComplete="username" required/></label>
      <label className="block">Password<input className={control+" block w-full"} name="password" type="password" autoComplete="current-password" minLength={12} required/></label>
      {workspace && <input type="hidden" name="workspace" value={workspace}/>}
      {!workspace && <p>For returning access, open your distributor’s customer portal link.</p>}
      <details><summary>First time here? Enter your setup code</summary>
        <label className="block pt-2">One-time code<input className={control+" block w-full"} name="code" autoComplete="off" maxLength={43}/></label>
        <p>Choose a password with at least 12 characters.</p>
      </details>
      <button className={button}>Continue</button>
    </form>
  </main>;
  const distributorId=customer.distributorId, currency=customer.distributor.defaultCurrency.toUpperCase();
  const [announcements,prices,requests]=await Promise.all([
    prisma.retailAnnouncement.findMany({where:{distributorId,active:true},select:{id:true,title:true,message:true},orderBy:{createdAt:"desc"},take:20}),
    prisma.retailPrice.findMany({where:{distributorId,currency},select:{variantId:true,cents:true,currency:true},take:500}),
    prisma.retailRequest.findMany({where:{distributorId,customerId:customer.id},orderBy:{createdAt:"desc"},take:40}),
  ]);
  const variants=await prisma.productVariant.findMany({where:{id:{in:prices.map(p=>p.variantId)},isActive:true,product:{isActive:true}},
    select:{id:true,sizeLabel:true,product:{select:{name:true,sku:true}}},orderBy:[{product:{name:"asc"}},{sizeLabel:"asc"}]});
  const priceIndex=new Map(prices.map(p=>[p.variantId,p]));
  return <main className="mx-auto max-w-5xl space-y-5 px-4 py-6 text-[#111111]">
    <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#111111] p-6 text-[#f2ede8]">
      <div><p>{customer.distributor.name} · Customer Portal</p><h1 className="font-serif text-3xl">Welcome, {customer.name}</h1></div>
      <form action={customerLogout}><button className={control}>Sign out</button></form>
    </header>
    {message && <p role="status">{message}</p>}
    <section className={card}><h2 className="flex items-center gap-2 text-xl"><Megaphone aria-hidden size={20}/> Announcements</h2>
      {announcements.length===0 && <p>No announcements yet.</p>}
      {announcements.map(a=><article className="border-t pt-2" key={a.id}><h3 className="font-semibold">{a.title}</h3><p className="whitespace-pre-wrap">{a.message}</p></article>)}
    </section>
    <section className={card}><h2 className="text-xl">Products and prices</h2>
      {variants.length===0 && <p>Your distributor has not published prices yet.</p>}
      {variants.map(v=>{
        const p=priceIndex.get(v.id)!;
        return <form action={submitCustomerRequest} key={v.id} className="grid items-center gap-3 border-t py-3 sm:grid-cols-[1fr_auto_auto]">
          <p>{v.product.sku} · {v.product.name} · {v.sizeLabel}<br/>{p.currency} {(p.cents/100).toFixed(2)} per sheet</p>
          <input type="hidden" name="variant" value={v.id}/><input type="hidden" name="nonce" value={randomUUID()}/>
          <input type="hidden" name="price" value={p.currency+":"+p.cents}/>
          <label>Sheets <input className={control+" w-24"} type="number" name="qty" min={1} max={10000} step={1} defaultValue={1} required/></label>
          <button className={button}>Request order</button>
        </form>;
      })}
    </section>
    <section className={card}><h2 className="flex items-center gap-2 text-xl"><Package aria-hidden size={20}/> My requests</h2>
      {requests.length===0 && <p>No order requests yet.</p>}
      {requests.map(r=><p key={r.id}>{r.itemLabel} · {r.qty} sheets · {r.currency} {(r.qty*r.unitCents/100).toFixed(2)} · {r.status.toLowerCase()}</p>)}
    </section>
  </main>;
}
