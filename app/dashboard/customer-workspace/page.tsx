import Link from "next/link";
import { Megaphone, Package, Tags, Users } from "lucide-react";
import { retailDistributor } from "@/lib/retail";
import { prisma } from "@/lib/db";
import CustomerInvite from "./customer-invite";
import { archiveCustomerAnnouncement, publishCustomerAnnouncement, removeCustomerPrice, saveCustomerPrice, setCustomerAccess, updateCustomerRequest } from "./actions";
export const dynamic="force-dynamic";
const card="space-y-4 rounded-2xl border border-[#c7cdc8] bg-white p-5";
const control="rounded-lg border border-[#c7cdc8] px-3 py-2";
const submit="rounded-lg bg-[#525440] px-4 py-2 text-white";
export default async function CustomerWorkspace({searchParams}:{searchParams:{notice?:string}}) {
  const d=await retailDistributor();
  if(!d) return <p>Your CasaDenza administrator hasn’t enabled the customer workspace for this account.</p>;
  const [customers, prices, variants, announcements, requests]=await Promise.all([
    prisma.retailCustomer.findMany({where:{distributorId:d.id},select:{id:true,name:true,email:true,enabled:true,passwordHash:true},orderBy:{createdAt:"desc"},take:100}),
    prisma.retailPrice.findMany({where:{distributorId:d.id},take:500}),
    prisma.productVariant.findMany({where:{isActive:true,product:{isActive:true}},include:{product:{select:{name:true,sku:true}}},orderBy:[{product:{name:"asc"}},{sizeLabel:"asc"}]}),
    prisma.retailAnnouncement.findMany({where:{distributorId:d.id,active:true},orderBy:{createdAt:"desc"},take:50}),
    prisma.retailRequest.findMany({where:{distributorId:d.id},include:{customer:{select:{name:true}}},orderBy:{createdAt:"desc"},take:100}),
  ]);
  const labels=new Map(variants.map(v=>[v.id,v.product.sku+" · "+v.product.name+" · "+v.sizeLabel]));
  const notices:Record<string,string>={price:"Choose an active variant and enter a positive price with up to two decimals.",currency:"This workspace currency isn’t supported yet.",saved:"Customer price saved.",announcement:"Enter a title and message within the limits.",published:"Published to your customer portal."};
  return <div className="mx-auto max-w-5xl space-y-5 text-[#111111]">
    <header className="rounded-2xl bg-[#111111] p-6 text-[#f2ede8]"><p>{d.name} · Distributor</p><h1 className="font-serif text-3xl">Customer Workspace</h1><p>Manage your own customers. CasaDenza wholesale prices and orders are unchanged.</p></header>
    {searchParams.notice && Object.prototype.hasOwnProperty.call(notices,searchParams.notice) && <p role="status">{notices[searchParams.notice]}</p>}
    <nav className="flex flex-wrap gap-3 underline"><a href="#customers">Customers</a><a href="#pricing">Customer pricing</a><a href="#announcements">Announcements</a><a href="#requests">Order requests</a></nav>
    <section id="customers" className={card}>
      <h2 className="flex items-center gap-2 text-xl"><Users aria-hidden size={20}/> Customer logins</h2>
      <p>Give each customer the portal link, their login email and their one-time code. <Link className="underline" href={`/customer-portal?workspace=${encodeURIComponent(d.id)}`}>Open customer portal</Link></p>
      <CustomerInvite/>
      {customers.length===0 && <p>No customer accounts yet.</p>}
      {customers.map(c=><form action={setCustomerAccess} key={c.id} className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
        <p>{c.name} · {c.email} · {c.enabled ? c.passwordHash ? "Active":"Setup pending":"Suspended"}</p>
        <input type="hidden" name="id" value={c.id}/><input type="hidden" name="enabled" value={String(!c.enabled)}/>
        <button className={control}>{c.enabled?"Suspend access":"Restore access"}</button></form>)}
    </section>
    <section id="pricing" className={card}>
      <h2 className="flex items-center gap-2 text-xl"><Tags aria-hidden size={20}/> Customer price list</h2>
      <p>Set your resale price per sheet and size in {d.defaultCurrency}. Unpriced products are not orderable here.</p>
      <form action={saveCustomerPrice} className="flex flex-wrap items-end gap-3">
        <label className="min-w-0 basis-full sm:basis-1/2">Product and size<select className={control+" block w-full"} name="variant" required><option value="">Choose product and size</option>{variants.map(v=><option key={v.id} value={v.id}>{labels.get(v.id)}</option>)}</select></label>
        <label>Price per sheet<input className={control+" block w-32"} required type="number" min="0.01" max="999999.99" step="0.01" name="amount"/></label>
        <button className={submit}>Save price</button>
      </form>
      {prices.map(p=><form key={p.variantId} action={removeCustomerPrice} className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
        <p>{labels.get(p.variantId)??"Archived product"} · {p.currency} {(p.cents/100).toFixed(2)}</p>
        <input type="hidden" name="variant" value={p.variantId}/><button className={control}>Remove price</button></form>)}
    </section>
    <section id="announcements" className={card}>
      <h2 className="flex items-center gap-2 text-xl"><Megaphone aria-hidden size={20}/> Customer announcements</h2>
      <p>Published in the portal for your customers only. No emails are sent.</p>
      <form action={publishCustomerAnnouncement} className="space-y-3">
        <label className="block">Title<input className={control+" block w-full"} name="title" required maxLength={100}/></label>
        <label className="block">Message<textarea className={control+" block w-full"} name="message" required maxLength={2000} rows={3}/></label>
        <button className={submit}>Publish to my customers</button>
      </form>
      {announcements.map(a=><form key={a.id} action={archiveCustomerAnnouncement} className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
        <p>{a.title}</p><input type="hidden" name="id" value={a.id}/><button className={control}>Archive</button></form>)}
    </section>
    <section id="requests" className={card}>
      <h2 className="flex items-center gap-2 text-xl"><Package aria-hidden size={20}/> Customer order requests</h2>
      <p>Accept or decline here. Accepting does not place a wholesale order with CasaDenza.</p>
      {requests.length===0 && <p>No requests yet.</p>}
      {requests.map(r=><div key={r.id} className="space-y-2 border-t pt-3">
        <p>{r.customer.name} · {r.itemLabel} · {r.qty} sheets · {r.currency} {(r.qty*r.unitCents/100).toFixed(2)} · {r.status.toLowerCase()}</p>
        {r.status==="REQUESTED" && <form action={updateCustomerRequest} className="flex gap-2"><input type="hidden" name="id" value={r.id}/><button className={submit} name="status" value="ACCEPTED">Accept</button><button className={control} name="status" value="DECLINED">Decline</button></form>}
      </div>)}
    </section>
  </div>;
}
