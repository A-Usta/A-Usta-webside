import type { FastifyInstance } from 'fastify';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { supabase } from '../config/supabase.js';
import { kapitalTestConfig, createKapitalTestOrder, verifyKapitalTestOrder, verifyKapitalTestCard, validTestCheckoutUrl, type CardSaveRejection } from '../payments/kapital-bank.js';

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
  const body=request.body as {kind?:string;subject_id?:string;wallet_minor?:number;expected_minor?:number;card_consent?:boolean}|null;
  if(!actor||!body||!['promotion','wallet','charging','service','ad','charging_session','card'].includes(body.kind||'')||typeof body.subject_id!=='string'||!UUID.test(body.subject_id)||
     (!Number.isSafeInteger(body.expected_minor)||Number(body.expected_minor)<1||Number(body.expected_minor)>100000000)||
     (body.kind==='card'&&(body.card_consent!==true||body.expected_minor!==100))||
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
   const order=await createKapitalTestOrder(config,r.id,r.amount_minor,fetch,body.kind==='card');
   if(await rpc('austa_kapital_test_attach',{p_id:r.id,p_actor:actor,p_bank_id:order.id,p_url:order.checkoutUrl})!==true)throw new Error('Order attach failed');
   return {id:r.id,amount_minor:r.amount_minor,state:'pending',checkout_url:order.checkoutUrl,test:true};
  }catch{return reply.code(503).send({message:'TEST ödəniş sorğusu açılmadı. Pul tutulduğunu və ya xidmətin aktivləşdiyini təsdiqləmirik.'});}
 });
 app.get('/payments/kapital/test-account',{preHandler:requireAuth},async(request,reply)=>{
  reply.header('cache-control','no-store');
  if(!kapitalTestConfig(process.env))return reply.code(503).send({message:'Bank TEST ödənişi aktiv deyil.'});
  try{return await rpc('austa_kapital_test_account',{p_actor:(request as AuthenticatedRequest).user.id});}
  catch{return reply.code(503).send({message:'TEST hesab məlumatı açıla bilmədi.'});}
 });
 // Additional payable subjects are read from private server-owned records.
 app.get('/payments/kapital/test-subjects',{preHandler:requireAuth},async(request,reply)=>{
  reply.header('cache-control','no-store');
  if(!kapitalTestConfig(process.env))return reply.code(503).send({message:'Bank TEST ödənişi aktiv deyil.'});
  try{return await rpc('austa_kapital_test_subjects',{p_actor:(request as AuthenticatedRequest).user.id});}
  catch{return reply.code(503).send({message:'Ödəniş siyahısı açıla bilmədi.'});}
 });
 app.post('/payments/kapital/test-ad-request',{preHandler:requireAuth},async(request,reply)=>{
  reply.header('cache-control','no-store');
  if(!kapitalTestConfig(process.env))return reply.code(503).send({message:'Bank TEST ödənişi aktiv deyil.'});
  const b=request.body as {request_id?:string;placement?:string;days?:number;description?:string}|null;
  if(!b||typeof b.request_id!=='string'||!UUID.test(b.request_id)||!['top','left','right'].includes(b.placement||'')||!Number.isSafeInteger(b.days)||Number(b.days)<1||Number(b.days)>90||typeof b.description!=='string'||b.description.trim().length<3||b.description.trim().length>1000)
   return reply.code(400).send({message:'Reklam müraciətinin məlumatları düzgün deyil.'});
  try{return {id:await rpc('austa_kapital_test_ad_request',{p_actor:(request as AuthenticatedRequest).user.id,p_request:b.request_id,p_placement:b.placement,p_days:b.days,p_description:b.description}),test:true};}
  catch{return reply.code(409).send({message:'Reklam müraciəti qeydə alınmadı.'});}
 });
 app.post('/payments/kapital/test-quote',{preHandler:requireAuth},async(request,reply)=>{
  reply.header('cache-control','no-store');
  if(!kapitalTestConfig(process.env))return reply.code(503).send({message:'Bank TEST ödənişi aktiv deyil.'});
  const b=request.body as {kind?:string;subject_id?:string;amount_minor?:number;reference?:string}|null;
  if(!b||!['ad','charging_session'].includes(b.kind||'')||typeof b.subject_id!=='string'||!UUID.test(b.subject_id)||!Number.isSafeInteger(b.amount_minor)||Number(b.amount_minor)<1||Number(b.amount_minor)>100000000||typeof b.reference!=='string'||b.reference.trim().length<3||b.reference.trim().length>160)
   return reply.code(400).send({message:'Təsdiqlənmiş məbləğ və sənəd istinadı tələb olunur.'});
  try{return {id:await rpc('austa_kapital_test_quote',{p_actor:(request as AuthenticatedRequest).user.id,p_kind:b.kind,p_subject:b.subject_id,p_minor:b.amount_minor,p_reference:b.reference}),test:true};}
  catch{return reply.code(409).send({message:'Qiymət təsdiqlənmədi. Admin icazəsini, mövcud sorğunu və sənədi yoxlayın.'});}
 });
 async function reconcile(id:string,actor:string|null,bankId:string|null) {
  const config=kapitalTestConfig(process.env);
  if(!config)throw new Error('Disabled');
  const receipt=await rpc('austa_kapital_test_read',{p_id:id,p_actor:actor,p_bank_id:bankId});
  if(!receipt)return null;
  if(!receipt.bank_id)return {id,state:receipt.state,test:true};
  const state=await verifyKapitalTestOrder(config,receipt.bank_id,receipt.amount_minor);
  const confirmed=await rpc('austa_kapital_test_confirm',{p_id:id,p_bank_id:receipt.bank_id,p_amount_minor:receipt.amount_minor,p_state:state});
  if(receipt.kind==='card'&&state==='paid'&&confirmed==='paid'){
   let reason:CardSaveRejection|'database_not_saved'|'unknown'='unknown';
   const card=await verifyKapitalTestCard(config,receipt.bank_id,fetch,value=>{reason=value;});
   const saved=card?await rpc('austa_kapital_test_save_card',{p_id:id,p_bank_id:receipt.bank_id,p_stored_id:card.storedId,p_brand:card.brand,p_last4:card.last4,p_month:card.month,p_year:card.year}):false;
   if(saved!==true){
    if(card)reason='database_not_saved';
    // A fixed outcome code is useful for TEST bank support; never log raw bank details.
    app.log.warn({payment_kind:'card',card_save_reason:reason},'Kapital TEST card not saved');
    return {id,state:confirmed,test:true,card_saved:false,card_save_reason:reason};
   }
   return {id,state:confirmed,test:true,card_saved:true};
  }
  return {id,state:confirmed,test:true};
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
   return reply.send(r.state==='paid'&&r.card_saved===true?'TEST kartı saxlanıldı. A-USTA-ya qayıdın.':r.state==='paid'&&r.card_saved===false?'Bank TEST ödənişini təsdiqlədi. Kart tokeni saxlanmadı; hesabınızda statusu yoxlayın. A-USTA-ya qayıdın.':r.state==='paid'?'Bank TEST ödənişini təsdiqlədi. Real ödəniş və paket aktivləşməsi deyil. A-USTA-ya qayıdın.':'Bank TEST ödənişi təsdiqlənmədi. A-USTA-ya qayıdın.');}
  catch{return reply.code(503).send('Bank nəticəsi hələ təsdiqlənmədi. A-USTA-ya qayıdın və statusu yeniləyin.');}
 });
}
