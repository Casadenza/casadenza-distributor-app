import assert from "node:assert/strict";
import test from "node:test";
import { parseRetailCents,retailOrderScope } from "../lib/retail-policy.mjs";
const customer={id:"customer-A",distributorId:"tenant-A",enabled:true,workspaceEnabled:true,currency:"EUR"};
const price={distributorId:"tenant-A",currency:"EUR",cents:4275,variantActive:true};
test("retail cents are exact and reject coercions and unsupported precision",()=>{
  assert.equal(parseRetailCents("42.75"),4275);
  assert.equal(parseRetailCents("42.5"),4250);
  for(const value of ["","0","-1","1e2","1.005","1000000","Infinity","42,75"]) assert.equal(parseRetailCents(value),null);
});
test("price and customer scope are snapshotted into the request",()=>{
  assert.deepEqual(retailOrderScope(customer,price,4),{customerId:"customer-A",distributorId:"tenant-A",qty:4,unitCents:4275,currency:"EUR"});
});
test("reject a different distributor's price, no price, wrong currency, retired product, invalid quantity or disabled access",()=>{
  for(const p of [{...price,distributorId:"tenant-B"},null,{...price,currency:"USD"},{...price,variantActive:false},{...price,cents:-1}]) assert.equal(retailOrderScope(customer,p,4),null);
  for(const qty of [0,-1,0.5,10001,NaN]) assert.equal(retailOrderScope(customer,price,qty),null);
  assert.equal(retailOrderScope({...customer,enabled:false},price,4),null);
  assert.equal(retailOrderScope({...customer,workspaceEnabled:false},price,4),null);
});
