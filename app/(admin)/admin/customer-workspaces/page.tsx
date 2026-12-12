import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireRetailAdmin, retailText } from "@/lib/retail";
export const dynamic="force-dynamic";
async function setWorkspace(f:FormData){
  "use server";
  await requireRetailAdmin();
  const id=retailText(f,"id"), enabled=retailText(f,"enabled")==="true";
  await prisma.$transaction(async tx=>{
    const changed=await tx.distributor.updateMany({where:{id,user:{role:"DISTRIBUTOR"}},data:{customerWorkspaceEnabled:enabled}});
    if(changed.count && !enabled) await tx.retailSession.deleteMany({where:{customer:{distributorId:id}}});
  });
  revalidatePath("/admin/customer-workspaces");
}
export default async function CustomerWorkspaces(){
  await requireRetailAdmin();
  const rows=await prisma.distributor.findMany({where:{user:{role:"DISTRIBUTOR"}},orderBy:{name:"asc"},
    select:{id:true,name:true,country:true,customerWorkspaceEnabled:true,_count:{select:{retailCustomers:true}}}});
  return <main className="space-y-4"><h1 className="font-serif text-3xl">Distributor customer workspaces</h1>
    <p>Enable only after verifying the distributor’s agreement and territory. This does not change wholesale pricing or send invitations.</p>
    {rows.map(r=><form action={setWorkspace} key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4">
      <p>{r.name} · {r.country??"Territory not recorded"} · {r._count.retailCustomers} customers · {r.customerWorkspaceEnabled?"Enabled":"Disabled"}</p>
      <input type="hidden" name="id" value={r.id}/><input type="hidden" name="enabled" value={String(!r.customerWorkspaceEnabled)}/>
      <button className="rounded-lg bg-[#525440] px-4 py-2 text-white">{r.customerWorkspaceEnabled?"Disable workspace":"Enable workspace"}</button></form>)}
    </main>;
}
