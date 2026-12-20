import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import Module, { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import Fastify from "fastify";
import multipart from "@fastify/multipart";
import ts from "typescript";

const sourcePath=path.resolve("src/routes/whatsapp-support.ts"),source=readFileSync(sourcePath,"utf8"),localRequire=createRequire(import.meta.url);
function harness(options:{admin?:boolean;lastInbound?:string;metaReady?:boolean;metaNumberMismatch?:boolean}={}){
 const outbound:any[]=[],requests:any[]=[];
 const db={from(table:string){const filters:Record<string,unknown>={};const q:any={select(){return q;},eq(key:string,value:unknown){filters[key]=value;return q;},maybeSingle(){const yes=table==='profiles'&&filters.id==='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'&&filters.role==='admin'&&filters.is_active===true&&(options.admin!==false);return Promise.resolve({data:yes?{id:filters.id}:null,error:null});}};return q;},async rpc(name:string,args:any){requests.push({name,args});if(name==='austa_admin_list_whatsapp_support_conversations')return {data:[{id:'11111111-1111-4111-8111-111111111111',customer_phone:'994501234567',customer_name:'Aysel',status:'open',category:'general',unread_count:1}],error:null};if(name==='austa_admin_get_whatsapp_support_conversation')return {data:[{id:args.p_conversation_id,customer_phone:'994501234567',last_inbound_at:options.lastInbound||new Date(Date.now()-60_000).toISOString()}],error:null};if(name==='austa_admin_record_whatsapp_support_outbound'){outbound.push(args);return {data:true,error:null};}return {data:true,error:null};}};
 let fetchCalls=0;const fetchImpl=async(url:any,init:any)=>{fetchCalls++;if(String(url).includes('/phone_numbers?fields=')){return {ok:true,json:async()=>({data:[{id:options.metaNumberMismatch?'000000000000000':'123456789012345',display_phone_number:'+994 99 234 27 62'}]})};}const parsed=JSON.parse(init.body);assert.equal(parsed.to,'994501234567');return {ok:true,json:async()=>({messages:[{id:'wamid.OUTBOUND123456'}]})};};
 const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const mod=new Module(sourcePath);mod.filename=sourcePath;
 mod.require=((id:string)=>{
  if(id==='../config/supabase.js')return {supabase:db};
  if(id==='../middleware/auth.js')return {requireAuth:async(request:any,reply:any)=>{
   const token=request.headers.authorization?.slice(7);
   if(!token)return reply.code(401).send({error:'Unauthorized'});
   request.user={id:token==='admin-token'?'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa':'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'};
  }};
  return localRequire(id);
 }) as NodeJS.Require;
 mod._compile(compiled,sourcePath);
 const app=Fastify();
 return {app,db,requests,outbound,get fetchCalls(){return fetchCalls;},async ready(){
  await app.register(multipart);
  await app.register((mod.exports as any).whatsappSupportRoutes,{supabase:db,fetchImpl,env:options.metaReady===false?{}:{META_GRAPH_API_VERSION:'v24.0',META_WA_WABA_ID:'123456789012345678',META_WA_PHONE_NUMBER_ID:'123456789012345',META_WA_ACCESS_TOKEN:'x'.repeat(30),META_WA_BUSINESS_NUMBER:'+994992342762',META_WA_WEBHOOK_VERIFY_TOKEN:'verify-token-value',META_WA_APP_SECRET:'a'.repeat(32)}});
  await app.ready();
 }};
}

test('WhatsApp customer-support API is admin-only and never returns credentials',async()=>{
 const h=harness();await h.ready();try{
  const denied=await h.app.inject({method:'GET',url:'/admin/whatsapp/conversations',headers:{authorization:'Bearer user-token'}});assert.equal(denied.statusCode,403);
  const list=await h.app.inject({method:'GET',url:'/admin/whatsapp/conversations',headers:{authorization:'Bearer admin-token'}});assert.equal(list.statusCode,200);assert.equal(list.json().conversations[0].customer_phone,'994501234567');
  const config=await h.app.inject({method:'GET',url:'/admin/whatsapp/config',headers:{authorization:'Bearer admin-token'}});assert.equal(config.json().configured,true);assert.equal(config.json().businessAccountVerified,true);assert.equal(config.json().businessNumber,'+994992342762');assert.equal(JSON.stringify(config.json()).includes('x'.repeat(20)),false);assert.equal(JSON.stringify(config.json()).includes('123456789012345'),false);
 }finally{await h.app.close();}
});

test('admin reply sends only an explicit customer-support message inside Meta 24-hour window',async()=>{
 const h=harness();await h.ready();try{
  const reply=await h.app.inject({method:'POST',url:'/admin/whatsapp/conversations/11111111-1111-4111-8111-111111111111/reply',headers:{authorization:'Bearer admin-token','content-type':'application/json'},payload:{text:'Salam, elan köməyinə baxırıq.'}});
  assert.equal(reply.statusCode,201,reply.body);assert.equal(reply.json().sent,true);assert.equal(h.fetchCalls,2);assert.equal(h.outbound.length,1);assert.equal(h.outbound[0].p_body,'Salam, elan köməyinə baxırıq.');
 }finally{await h.app.close();}
});

test('support reply refuses to send when Meta does not report the configured official number under the configured WABA',async()=>{
 const h=harness({metaNumberMismatch:true});await h.ready();try{const r=await h.app.inject({method:'POST',url:'/admin/whatsapp/conversations/11111111-1111-4111-8111-111111111111/reply',headers:{authorization:'Bearer admin-token','content-type':'application/json'},payload:{text:'test'}});assert.equal(r.statusCode,503);assert.equal(h.fetchCalls,1);assert.equal(h.outbound.length,0);}finally{await h.app.close();}
});

test('support reply rejects out-of-window send and refuses an unconfigured Meta token',async()=>{
 const h=harness({lastInbound:new Date(Date.now()-25*60*60*1000).toISOString()});await h.ready();try{const r=await h.app.inject({method:'POST',url:'/admin/whatsapp/conversations/11111111-1111-4111-8111-111111111111/reply',headers:{authorization:'Bearer admin-token','content-type':'application/json'},payload:{text:'test'}});assert.equal(r.statusCode,409);assert.equal(h.fetchCalls,0);}finally{await h.app.close();}
 const disabled=harness({metaReady:false});await disabled.ready();try{const r=await disabled.app.inject({method:'POST',url:'/admin/whatsapp/conversations/11111111-1111-4111-8111-111111111111/reply',headers:{authorization:'Bearer admin-token','content-type':'application/json'},payload:{text:'test'}});assert.equal(r.statusCode,503);assert.equal(disabled.fetchCalls,0);}finally{await disabled.app.close();}
});

test('support routes do not attach to order, reservation, maintenance, push, or OTP code paths',()=>{
 assert.doesNotMatch(source,/service_orders|rental_bookings|charging_reservations|austa_.*notification|whatsapp-send-sms/i);
 assert.match(source,/\/admin\/whatsapp\/conversations\/:conversationId\/reply/);
 assert.match(source,/austa_admin_whatsapp_media_allowed/);
});
