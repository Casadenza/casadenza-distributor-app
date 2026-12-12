"use client";
import { useFormState } from "react-dom";
import { createCustomer } from "./actions";
export default function CustomerInvite() {
  const [state, action]=useFormState(createCustomer,{message:""});
  return <form action={action} className="space-y-3">
    <div className="grid gap-3 sm:grid-cols-2">
      <label>Customer name<input className="block w-full rounded border p-2" name="name" required maxLength={120}/></label>
      <label>Login email<input className="block w-full rounded border p-2" name="email" type="email" required maxLength={254}/></label>
    </div>
    <button className="rounded-lg bg-[#525440] px-4 py-2 text-white">Create customer login</button>
    {state.message && <p role="status">{state.message}</p>}
    {state.code && <label>One-time setup code<input readOnly className="block w-full rounded border p-2 font-mono" value={state.code} onFocus={e=>e.currentTarget.select()}/></label>}
  </form>;
}
