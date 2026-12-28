import test from 'node:test';
import assert from 'node:assert/strict';
import { kapitalTestConfig, createKapitalTestOrder, verifyKapitalTestOrder, verifyKapitalTestCard, validTestCheckoutUrl } from '../src/payments/kapital-bank.ts';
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

test('card registration uses bank-hosted capture, only a verified masked TEST card can be stored',async()=>{
 await createKapitalTestOrder(cfg,reference,100,async(_url,init)=>{
 const order=JSON.parse(String(init?.body)).order;
 assert.equal(order.amount,'1.00');assert.equal(order.aut.purpose,'AddCard');
 assert.equal(order.initiationEnvKind,'Browser');
 assert.deepEqual(order.hppCofCapturePurposes,['UnspecifiedMit','Cit','Recurring']);
 return response({id:123,hppUrl:'https://txpgtst.kapitalbank.az/flex',password:'fixture',status:'Preparing'});
 },true);
 const base={id:123,currency:'AZN',amount:1,status:'FullyPaid',storedTokens:[{id:987}],srcToken:{paymentMethod:'Card',role:'Src',status:'Active',displayName:'510307******3118',card:{expiration:'0125',brand:'Mastercard'}}};
 const verify=(o:object)=>verifyKapitalTestCard(cfg,'123',async()=>response(o));
 assert.deepEqual(await verify(base),{storedId:'987',brand:'Mastercard',last4:'3118',month:1,year:2025});
 for(const change of [{storedTokens:[]},{storedTokens:[{id:'untrusted'}]},{srcToken:{...base.srcToken,displayName:'5103071234563118'}},{srcToken:{...base.srcToken,status:'Inactive'}}])assert.equal(await verify({...base,...change}),null);
 for(const change of [{id:124},{currency:'USD'},{amount:2},{status:'Pending'}])await assert.rejects(verify({...base,...change}));
});

test('card rejection diagnostics are fixed codes with no raw bank data; validation remains fail-closed',async()=>{
 const source={paymentMethod:'Card',role:'Src',status:'Active',displayName:'510307******3118',card:{expiration:'0727',brand:'Mastercard'}};
 const base={id:123,currency:'AZN',amount:1,status:'FullyPaid',storedTokens:[{id:987}],srcToken:source};
 const cases=[
  [{storedTokens:undefined},'token_missing'],
  [{storedTokens:[]},'token_missing'],
  [{storedTokens:[{id:987},{id:988}]},'token_ambiguous'],
  [{storedTokens:{}},'token_ambiguous'],
  [{srcToken:{...source,status:'Inactive'}},'source_invalid'],
  [{storedTokens:[{id:'invalid-secret'}]},'token_invalid'],
  [{srcToken:{...source,displayName:'unmasked-sensitive-value'}},'mask_invalid'],
  [{srcToken:{...source,card:{expiration:'invalid-sensitive-value'}}},'expiry_invalid'],
 ] as const;
 for(const [change,expected] of cases){
  const reasons:unknown[]=[];
  assert.equal(await verifyKapitalTestCard(cfg,'123',async()=>response({...base,...change}),code=>reasons.push(code)),null);
  assert.deepEqual(reasons,[expected]);
 }
 const reasons:unknown[]=[];
 assert.ok(await verifyKapitalTestCard(cfg,'123',async()=>response(base),code=>reasons.push(code)));
 assert.deepEqual(reasons,[]);
});
