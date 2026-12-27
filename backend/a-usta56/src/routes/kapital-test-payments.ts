import type { FastifyInstance } from 'fastify';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { supabase } from '../config/supabase.js';
import { kapitalTestConfig, createKapitalTestOrder, verifyKapitalTestOrder, validTestCheckoutUrl } from '../payments/kapital-bank.js';

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
async function rpc(name:string,args:Record<string,unknown>) {
 const {data,error}=await supabase.rpc(name,args);
 if(error) throw new Error('Payment database unavailable');
 return data;
}
export async function kapitalTestPaymentRoutes(app:FastifyInstance) {
 app.post('/payments/kapital/test-checkout',{preHandler:requireAuth},async(request,reply)=>{
  reply.header('cache-control','no-store');
  const config=kapitalTestConfig(process.env);
  if(!config)return reply.code(503).send({message:'Bank TEST ödənişi aktiv deyil.'});
  const actor=(request as AuthenticatedRequest).user?.id;
  const body=request.body as {kind?:string;subject_id?:string;wallet_minor?:number;expected_minor?:number}|null;
  if(!actor||!body||!['promotion','wallet','charging'].includes(body.kind||'')||typeof body.subject_id!=='string'||!UUID.test(body.subject_id)||
     (!Number.isSafeInteger(body.expected_minor)||Number(body.expected_minor)<1||Number(body.expected_minor)>100000000)||
     (body.kind==='wallet'&&(!Number.isSafeInteger(body.wallet_minor)||Number(body.wallet_minor)<100||Number(body.wallet_minor)>100000000)))return reply.code(400).send({message:'Ödəniş sorğusu düzgün deyil.'});
  try{
   const r=await rpc('austa_kapital_test_claim',{p_actor:actor,p_kind:body.kind,p_subject:body.subject_id,p_wallet_minor:body.kind==='wallet'?body.wallet_minor:null,p_expected_minor:body.expected_minor});
   if(!r?.id||!UUID.test(r.id)||!Number.isSafeInteger(r.amount_minor))throw new Error('Invalid receipt');
   if(!r.fresh){
    if(r.state==='pending'&&validTestCheckoutUrl(r.checkout_url))return {id:r.id,amount_minor:r.amount_minor,state:r.state,checkout_url:r.checkout_url,test:true};
    if(r.state==='creating')return reply.code(409).send({message:'TEST sorğusunun bank nəticəsi aydın deyil. İkinci bank sifarişi yaradılmadı.'});
    return {id:r.id,amount_minor:r.amount_minor,state:r.state,test:true};
   }
   // A timeout is ambiguous: never create another bank order for this receipt automatically.
   const order=await createKapitalTestOrder(config,r.id,r.amount_minor);
   if(await rpc('austa_kapital_test_attach',{p_id:r.id,p_actor:actor,p_bank_id:order.id,p_url:order.checkoutUrl})!==true)throw new Error('Order attach failed');
   return {id:r.id,amount_minor:r.amount_minor,state:'pending',checkout_url:order.checkoutUrl,test:true};
  }catch{return reply.code(503).send({message:'TEST ödəniş sorğusu açılmadı. Pul tutulduğunu və ya xidmətin aktivləşdiyini təsdiqləmirik.'});}
 });
 async function reconcile(id:string,actor:string|null,bankId:string|null) {
  const config=kapitalTestConfig(process.env);
  if(!config)throw new Error('Disabled');
  const receipt=await rpc('austa_kapital_test_read',{p_id:id,p_actor:actor,p_bank_id:bankId});
  if(!receipt)return null;
  if(!receipt.bank_id)return {id,state:receipt.state,test:true};
  const state=await verifyKapitalTestOrder(config,receipt.bank_id,receipt.amount_minor);
  return {id,state:await rpc('austa_kapital_test_confirm',{p_id:id,p_bank_id:receipt.bank_id,p_amount_minor:receipt.amount_minor,p_state:state}),test:true};
 }
 app.get('/payments/kapital/test-status/:id',{preHandler:requireAuth},async(request,reply)=>{
  reply.header('cache-control','no-store');
  const actor=(request as AuthenticatedRequest).user?.id;
  const {id}=request.params as {id:string};
  if(!actor||!UUID.test(id))return reply.code(400).send({message:'Yanlış ödəniş ID-si.'});
  try{const r=await reconcile(id,actor,null);return r||reply.code(404).send({message:'TEST ödənişi tapılmadı.'});}
  catch{return reply.code(503).send({message:'Bank nəticəsi hələ təsdiqlənmədi.'});}
 });
 // Browser return is only a trigger; STATUS and all other callback fields are untrusted.
 app.get('/payments/kapital/test-return/:id',async(request,reply)=>{
  reply.header('cache-control','no-store').header('referrer-policy','no-referrer').type('text/plain; charset=utf-8');
  const {id}=request.params as {id:string};
  const {ID}=request.query as {ID?:string};
  if(!UUID.test(id)||typeof ID!=='string'||!/^([1-9][0-9]{0,14})$/.test(ID))return reply.code(400).send('Yanlış TEST bank sorğusu.');
  try{const r=await reconcile(id,null,ID);if(!r)return reply.code(404).send('TEST sorğusu tapılmadı.');
   return reply.send(r.state==='paid'?'Bank TEST ödənişini təsdiqlədi. Real ödəniş və paket aktivləşməsi deyil. A-USTA-ya qayıdın.':'Bank TEST ödənişi təsdiqlənmədi. A-USTA-ya qayıdın.');}
  catch{return reply.code(503).send('Bank nəticəsi hələ təsdiqlənmədi. A-USTA-ya qayıdın və statusu yeniləyin.');}
 });
}
