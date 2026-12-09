const {test,before,after}=require('node:test');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const {randomUUID,createHash}=require('node:crypto');
const {PGlite}=require(process.env.P12A_PGLITE_MODULE||'@electric-sql/pglite');
const root=path.resolve(__dirname,'../..');
const fixture=fs.readFileSync(path.join(__dirname,'fixtures/pre-p2c-contract.sql'),'utf8');
const reviewed=fs.readFileSync(path.join(root,'supabase/migrations/20261102000000_p2c_service_order_integrity.sql'),'utf8');
const customer=randomUUID(),provider=randomUUID(),foreign=randomUUID();
const mutations={
 cas:["IF jsonb_typeof(p_expected) IS DISTINCT FROM 'object'", "IF false AND (jsonb_typeof(p_expected) IS DISTINCT FROM 'object'", "IS DISTINCT FROM o.price_responded_at THEN", "IS DISTINCT FROM o.price_responded_at) THEN",'F03 stale snapshot'],
 actor:['a.provider_id<>p_actor_id','false','F03 wrong provider'],
 append:["evidence_files=o.evidence_files||jsonb_build_array(p_record)","evidence_files=jsonb_build_array(p_record)",'F04 appends preserve'],
 cancel:["status IN ('offered','accepted','in_progress')","status IN ('offered','accepted')",'F05 cancellation includes'],
 insert:["IF NOT FOUND OR parent_status<>'pending' THEN","IF false THEN",'F05 late assignment'],
};
function mutationSQL(name){const m=mutations[name];assert.ok(m);let s=reviewed;if(name==='cas'){assert.ok(s.includes(m[0])&&s.includes(m[2]));return s.replace(m[0],m[1]).replace(m[2],m[3]);}assert.ok(s.includes(m[0]));return s.replaceAll(m[0],m[1]);}
const acceptanceDefinition=reviewed.match(/CREATE OR REPLACE FUNCTION public\.accept_service_order_assignment_atomic[\s\S]*?\$acceptance\$[\s\S]*?\$acceptance\$;/)[0];
const originalAcceptance=fixture.match(/CREATE OR REPLACE FUNCTION public\.accept_service_order_assignment_atomic[\s\S]*?\$function\$[\s\S]*?\$function\$/)[0];
const acceptanceBody=acceptanceDefinition.split('$acceptance$')[1];
const reviewedAcceptanceMD5='0b2d208972a5749b1698bfbaabb23c3f';
let db,acceptanceBefore;
async function catalog(c=db){return (await c.query("SELECT p.oid::text AS oid,pg_get_functiondef(p.oid) AS def,p.prosrc,p.proacl::text AS acl,p.proowner::text AS owner,p.prosecdef,p.proconfig,p.provolatile,p.prokind,p.proretset,p.pronargs,p.proargtypes::text,p.proargnames,pg_get_function_result(p.oid) result,l.lanname FROM pg_proc p JOIN pg_language l ON l.oid=p.prolang WHERE p.oid='public.accept_service_order_assignment_ato