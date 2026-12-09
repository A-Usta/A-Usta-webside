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
   const token=request.headers.aut