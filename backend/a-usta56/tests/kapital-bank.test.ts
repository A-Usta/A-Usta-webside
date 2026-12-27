import test from 'node:test';
import assert from 'node:assert/strict';
import { kapitalTestConfig, createKapitalTestOrder, verifyKapitalTestOrder, validTestCheckoutUrl } from '../src/payments/kapital-bank.ts';
const cfg={authorization:'Basic fixture'};
const env={AUSTA_ENV:'test',SUPABASE_URL:'https://xnhxneziasqthkhhntkv.supabase.co',KAPITAL_TEST_ENABLED:'true',KAPITAL_TEST_USER:'fixture',KAPITAL_TEST_PASSWORD:'fixture'};
const reference='0b6a278c-fb39-4e7e-aef4-66a9a9e01029';
const response=(order:object)=>new Response(JSON.stringify({order}),{status:200});
test('only explicit TEST with exact test database can enable adapter',()=>{
 assert.ok(kapitalTestConfig(env));
 for(const change of [{AUSTA_ENV:'production'},{SUPABASE_URL:'https://a-usta.supabase.co'},{KAPITAL_TEST_ENABLED:'false'},{KAPITAL_TEST_PASSWORD:''}])assert.equal(kapitalTestConfig({...env,...change}),null);
});
test('creates a hosted order with exact server amount, fixed callback and no duplicate /flex',async()=>{
 const order=await createKapitalTestOrder(cfg,reference,149,async(url,init)=>{
  assert.equal(url,'https://txpgtst.kapitalbank.az/api/order');
  assert.equal(init?.redirect,'error');
  const body=JSON.parse(String(init?.body)).order;
  assert.equal(body.amount,'1.49');assert.equal(body.currency,'AZN');assert.equal(body.typeRid,'Order_SMS');
  assert.equal(body.hppRedirectUrl,'https://austa-v40-m7-test-api.onrender.com/payments/kapital/test-return/'+reference);
  return response({id:123,hppUrl:'https://txpgtst.kapitalbank.az/flex',password:'x & y',status:'Preparing'});
 });
 assert.equal(order.id,'123');assert.ok(validTestCheckoutUrl(order.checkoutUrl));assert.equal(new URL(order.checkoutUrl).searchParams.get('password'),'x & y');
});
test('rejects foreign checkout hosts, redirects, malformed results',async()=>{
 for(const hppUrl of ['https://evil.example/flex','https://txpgtst.kapitalbank.az.evil.example/flex','https://txpgtst.kapitalbank.az/flex?bad=1','https://x@txpgtst.kapitalbank.az/flex']){
  await assert.rejects(createKapitalTestOrder(cfg,reference,149,async()=>response({id:123,hppUrl,password:'x',status:'Preparing'})));
 }
 await assert.rejects(createKapitalTestOrder(cfg,reference,1.1,async()=>{throw new Error('should not fetch');}),/Invalid amount/);
});
test('only matching fully paid bank response is accepted',async()=>{
 const base={id:123,typeRid:'Order_SMS',currency:'AZN',amount:'1.49',status:'FullyPaid'};
 assert.equal(await verifyKapitalTestOrder(cfg,'123',149,async(url)=>{assert.equal(url,'https://txpgtst.kapitalbank.az/api/order/123');return response(base);}), 'paid');
 for(const change of [{id:124},{typeRid:'Other'},{currency:'USD'},{amount:'1.48'},{amount:'1.4901'}])await assert.rejects(verifyKapitalTestOrder(cfg,'123',149,async()=>response({...base,...change})));
 for(const status of ['Preparing','Authorized','PartiallyPaid','unknown','Refunded'])assert.equal(await verifyKapitalTestOrder(cfg,'123',149,async()=>response({...base,status})),'pending');
 assert.equal(await verifyKapitalTestOrder(cfg,'123',149,async()=>response({...base,status:'Declined'})),'failed');
});
