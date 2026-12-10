import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import Module, { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import Fastify from "fastify";
import ts from "typescript";

const sourcePath=path.resolve("src/routes/whatsapp-webhook-proxy.ts"),source=readFileSync(sourcePath,"utf8"),localRequire=createRequire(import.meta.url);
function route(env:NodeJS.ProcessEnv,fetchImpl:typeof fetch){
 const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const mod=new Module(sourcePath);mod.filename=sourcePath;mod.require=((id:string)=>localRequire(id)) as NodeJS.Require;mod._compile(compiled,sourcePath);
 const app=Fastify();return {app,async ready(){await app.register((mod.exports as any).whatsappWebhookProxyRoutes,{env,fetchImpl});await app.ready();}};
}

test("Render webhook proxy forwards exact signed payload only to TEST Supabase Edge Function",async()=>{
 let seen:any;const h=route({AUSTA_ENV:"test",SUPABASE_URL:"https://xnhxneziasqthkhhntkv.supabase.co"},async(input:any,init:any)=>{seen={url:String(input),init};return new Response("EVENT_RECEIVED",{status:200,headers:{"content-type":"text/plain; charset=utf-8"}});});await h.ready();
 try{
  const raw='{"object":"whatsapp_business_account","entry":[]}';
  const res=await h.app.inject({method:"POST",url:"/webhooks/whatsapp",headers:{"content-type":"application/json","x-hub-signature-256":"sha256="+"a".repeat(64)},payload:raw});
  assert.equal(res.statusCode,200);assert.equal(seen.url,"https://xnhxneziasqthkhhntkv.supabase.co/functions/v1/whatsapp-webhook");assert.equal(Buffer.from(seen.init.body).toString(),raw);assert.equal(seen.init.headers["x-hub-signature-256"],"sha256="+"a".repeat(64));
 }finally{await h.app.close();}
});

test("Render webhook proxy refuses invalid signatures and every non-TEST Supabase target",async()=>{
 let calls=0;const fetchImpl=async()=>{calls++;return new Response("ok")};
 const testRoute=route({AUSTA_ENV:"test",SUPABASE_URL:"https://xnhxneziasqthkhhntkv.supabase.co"},fetchImpl);await testRoute.ready();
 try{const res=await testRoute.app.inject({method:"POST",url:"/webhooks/whatsapp",headers:{"content-type":"application/json"},payload:"{}"});assert.equal(res.statusCode,401);assert.equal(calls,0);}finally{await testRoute.app.close();}
 for(const env of [{AUSTA_ENV:"production",SUPABASE_URL:"https://xnhxneziasqthkhhntkv.supabase.co"},{AUSTA_ENV:"test",SUPABASE_URL:"https://yafpnqcoyvoclmxdlxxc.supabase.co"},{AUSTA_ENV:"test",SUPABASE_URL:"http://xnhxneziasqthkhhntkv.supabase.co"}]){
  const h=route(env,fetchImpl);await h.ready();try{const res=await h.app.inject({method:"GET",url:"/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=x&hub.challenge=y"});assert.equal(res.statusCode,404);}finally{await h.app.close();}
 }
 assert.equal(calls,0);
});
