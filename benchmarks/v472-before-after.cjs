'use strict';
// Same-process isolated fixtures; no hosted services, credentials, or real records.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const os = require('node:os');
const { execFileSync } = require('node:child_process');
const { performance } = require('node:perf_hooks');
const { setTimeout: delay } = require('node:timers/promises');
const { createHash } = require('node:crypto');
const ts = require('../backend/a-usta56/node_modules/typescript');
const { PGlite } = require('../tests/db/node_modules/@electric-sql/pglite');
const root = path.resolve(__dirname, '..');
const baseline = '8fd17e2d52ce28efa8dd86abcb91fdde8d731a46'; // merged V4.61 / #407
const baselineBlobs = {
  'assets/marketplace/seller-page.js': '82e45b5580f1f976791011985f35b6087d027425',
  'assets/marketplace/seller-identity.js': '8a3133ce84749376a297a4c66ebc02faf90ce925',
  'mobile/src/lib/themed-native.tsx': '848a2cf0b47d43a42eb38d6ccfdae95dbe0228b9',
  'backend/a-usta56/src/routes/service-orders.ts': '61c14627c8bd88db537ec25f59673dae77edb54d',
  'assets/homepage/homepage.js': 'e273aab3820b383b654f956a8038895a9503c4f2',
  'assets/homepage/mobile-preview.webp': '2930204e4c09f916e410997bbc9c2eaa5f22a6c4',
};
const git = (...args) => execFileSync('git', args, { cwd: root, maxBuffer: 16 * 1024 * 1024 });
const blobSha = buffer => createHash('sha1').update('blob '+buffer.length+'\0').update(buffer).digest('hex');
// Local imported checkouts may lack the remote commit object. An explicitly
// selected local revision is acceptable ONLY if all input blobs match the pins.
const localEquivalent = process.env.AUSTA_BENCHMARK_LOCAL_BASE;
if (process.env.CI) assert.ok(!localEquivalent, 'CI must compare the actual merged historical revision');
const old = file => {
  const bytes = git('show', (localEquivalent || baseline)+':'+file);
  assert.equal(blobSha(bytes), baselineBlobs[file], 'Historical source mismatch: '+file);
  return bytes;
};
const current = file => fs.readFileSync(path.join(root, file));
const asText = (before, file) => (before ? old(file) : current(file)).toString('utf8');
const samples = 30, warmups = 3;
const report = { schema: 1, baseline, baselineBlobs, candidateRevision: localEquivalent ? null : git('rev-parse','HEAD').toString().trim(),
  candidateSource: localEquivalent ? 'local workspace; see candidateBlobs' : 'checked-out CI commit',
  candidateBlobs: {}, environment: { node: process.version, platform: process.platform, arch: process.arch, cpu: os.cpus()[0]?.model },
  samples, warmups, unit: 'ms', scenarios: {}, limitations: ['isolated Node and PGlite fixtures, not hosted traffic or native device', 'synthetic transport delay, not measured network latency', 'p99 with 30 observations is the maximum, not a tail-latency SLA'] };
const percentile = (values,p) => [...values].sort((a,b)=>a-b)[Math.ceil(p*values.length)-1];
const stats = values => ({ n:values.length,p50:percentile(values,.5),p95:percentile(values,.95),p99:percentile(values,.99) });
function sameResult(a,b) { assert.deepEqual(JSON.parse(JSON.stringify(a)),JSON.parse(JSON.stringify(b))); }
function sliceBetween(source, start, end) {
  const a=source.indexOf(start), b=source.indexOf(end,a+start.length);
  assert.ok(a>=0&&b>a,'Source boundary not found: '+start);
  return source.slice(a,b);
}
function transpile(source) { return ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText; }
function counter() {
  let calls=0, peak=0, active=0;
  return {
    async run() { calls++; peak=Math.max(peak,++active); try { await delay(3); } finally { active--; } },
    counts(){assert.equal(active,0);return {calls,peak};}
  };
}
async function paired(name, make, verify) {
  const data={before:[],after:[]}; let counts;
  for(let i=-warmups;i<samples;i++){
    const results={};
    for(const before of (i%2===0?[true,false]:[false,true])){
      const key=before?'before':'after';
      const run=await make(before); // fixture construction excluded from timing
      const start=performance.now();
      const result=await run();
      const elapsed=performance.now()-start;
      results[key]=result;
      if(i>=0)data[key].push(elapsed);
    }
    sameResult(results.before.value,results.after.value);
    verify(results.before.counts,results.after.counts);
    counts={before:results.before.counts,after:results.after.counts};
  }
  report.scenarios[name]={before:{...stats(data.before),...counts.before},after:{...stats(data.after),...counts.after}};
}
function web(before) {
  const rows=Array.from({length:40},(_,i)=>({id:String(i),_source:'marketplace'}));
  const media=rows.map(row=>({listing_id:row.id,storage_path:'cover/'+row.id}));
  media.push({listing_id:'foreign',storage_path:'private/foreign'},{listing_id:'0',storage_path:'extra/0'});
  const signed=counter(), valid=new Set(media.slice(0,40).map(m=>m.storage_path));
  const check=(paths,ttl)=>{assert.equal(ttl,600);assert.ok(paths.every(p=>valid.has(p)));};
  const storage={
    async createSignedUrl(p,ttl){check([p],ttl);await signed.run();return p==='cover/1'?{error:'denied',data:null}:{data:{signedUrl:'https://fixture.invalid/'+p}};},
    async createSignedUrls(paths,ttl){check(paths,ttl);await signed.run();return {data:paths.map(p=>({path:p,signedUrl:p==='cover/1'?null:'https://fixture.invalid/'+p,error:p==='cover/1'?'denied':null}))};},
  };
  const window={addEventListener(){},AUSTA_SUPABASE:{from(){return {select(){return this;},in(){return this;},eq(){return this;},order(){return this;},then(resolve){return Promise.resolve({data:media,error:null}).then(resolve);}};},storage:{from(){return storage;}}}};
  vm.runInNewContext(asText(before,'assets/marketplace/seller-page.js'),{window,document:{readyState:'loading',addEventListener(){}}});
  return async()=>{await window.AUSTA_SELLER_PAGE.hydrateCards(rows);assert.equal(rows[1]._austaV151Image,undefined);assert.ok(rows.filter((_,i)=>i!==1).every(row=>row._austaV151Image==='https://fixture.invalid/cover/'+row.id));return {value:rows,counts:signed.counts()};};
}
function cache(before) {
  const calls=counter();
  const items=[{seller_profile_id:'a'},{seller_profile_id:'b'}];
  const window={addEventListener(){},AUSTA_SUPABASE:{from(table){assert.equal(table,'seller_profiles');return {select(){return this;},async in(_field,ids){await calls.run();return {data:ids.map(id=>({id,business_type:'dealer',display_name:'Public '+id,status:'active',verification_status:'verified',official_status:'approved',official_scope:'authorized'}))};}};}}};
  vm.runInNewContext(asText(before,'assets/marketplace/seller-identity.js'),{window,console});
  const api=window.AUSTA_SELLER_IDENTITY;
  return async()=>{const value=[];await api.hydrate(items);for(let i=0;i<10;i++){const a=await api.resolveFresh('a');const [b]=await api.hydrate([items[1]]);assert.equal(a.display_name,'Public a');assert.equal(b.display_name,'Public b');value.push([a,b]);}return {value,counts:calls.counts()};};
}
function mobile(before) {
  const source=asText(before,'mobile/src/lib/themed-native.tsx');
  let flattenCalls=0, identity=0;
  const fn=new Function('StyleSheet',transpile(sliceBetween(source,'const darkSurface','export function View'))+'\nreturn themedStyle;')({flatten:value=>{flattenCalls++;return value;}});
  const style=Object.freeze([Object.freeze({color:'#111',backgroundColor:'#fff',padding:12}),Object.freeze({margin:2})]);
  sameResult(fn(style,'dark'),[{color:'#EDF2F6',backgroundColor:'#151D26',padding:12},{margin:2}]);
  flattenCalls=0;
  return async()=>{let value;for(let i=0;i<10000;i++){value=fn(style,'light');if(value===style)identity++;}sameResult(value,style);return{value,counts:{flattenCalls,identity}};};
}
function backend(before) {
  const file='backend/a-usta56/src/routes/service-orders.ts',source=asText(before,file);
  const signing=counter();
  const supabase={storage:{from(bucket){assert.equal(bucket,'service-evidence');return {async createSignedUrls(paths,ttl){assert.equal(ttl,3600);assert.ok(paths.every(p=>/^order\/\d+\/(before|after)$/.test(p)));await signing.run();return {data:paths.map(p=>({signedUrl:'https://fixture.invalid/'+p}))};}};}}};
  const module={exports:{}};
  new Function('module','exports',transpile(current('backend/a-usta56/src/config/read-pool.ts').toString('utf8')))(module,module.exports);
  const {mapReadsBounded,serviceReadPool}=module.exports;
  const statement=source.match(/ordersWithEvidence = await [^\n]+;/)?.[0];
  assert.ok(statement,'route call site missing');
  const code=sliceBetween(source,'type ServiceEvidenceRecord =','function hasAssignmentEvidence')+'\nasync function run(enrichedOrders){let ordersWithEvidence;'+statement+'return ordersWithEvidence;}';
  const run=new Function('supabase','mapReadsBounded','serviceReadPool',transpile(code)+'\nreturn run;')(supabase,mapReadsBounded,serviceReadPool);
  const orders=Array.from({length:40},(_,i)=>({id:i,evidence_files:['before','after'].map(category=>({bucket:'service-evidence',path:'order/'+i+'/'+category,category}))}));
  return async()=>{const value=await run(orders);assert.equal(value.length,orders.length);for(const order of value)assert.equal(order.evidence_files.length,2);return{value,counts:signing.counts()};};
}
async function database() {
  const db=new PGlite();
  try{
    await db.exec('CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN;');
    for(const table of ['listing_media','auto_dealer_media','service_provider_media']){
      await db.exec('CREATE TABLE public.'+table+'(id bigint PRIMARY KEY,listing_id bigint NOT NULL,sort_order integer NOT NULL,created_at timestamptz NOT NULL,media_type text NOT NULL,owner_id text NOT NULL); ALTER TABLE public.'+table+' ENABLE ROW LEVEL SECURITY; GRANT SELECT ON public.'+table+' TO authenticated; CREATE POLICY scoped ON public.'+table+" FOR SELECT TO authenticated USING(owner_id=current_setting('fixture.actor',true));");
    }
    await db.exec("INSERT INTO public.auto_dealer_media SELECT i,(i-1)/10,i%10,timestamptz '2026-12-01T00:00:00Z'-i*interval '1 minute',CASE WHEN i%10=0 THEN 'video' ELSE 'image' END,CASE WHEN i<=10 THEN 'a' ELSE 'b' END FROM generate_series(1,100000) i; ANALYZE public.auto_dealer_media;");
    const query='SELECT id FROM public.auto_dealer_media WHERE listing_id=0 ORDER BY sort_order,created_at';
    const expected=(await db.query(query)).rows;
    assert.equal(expected.length,10);
    const collect=async()=>{
      const values=[];let plan;
      for(let i=-warmups;i<samples;i++){
        const explain=(await db.query('EXPLAIN (ANALYZE,FORMAT JSON) '+query)).rows[0]['QUERY PLAN'][0];
        if(i>=0)values.push(explain['Execution Time']);
        plan=explain.Plan;
      }
      const rows=(await db.query(query)).rows;sameResult(rows,expected);
      await db.exec("SET ROLE authenticated; SELECT set_config('fixture.actor','a',false);");
      assert.equal((await db.query(query)).rows.length,10);
      assert.equal((await db.query(query.replace('listing_id=0','listing_id=1'))).rows.length,0);
      await db.exec('RESET ROLE; SET ROLE anon');
      await assert.rejects(db.query(query),/permission denied/);await db.exec('RESET ROLE');
      return {...stats(values),plan};
    };
    const before=await collect();
    await db.exec(current('supabase/migrations/20261230233000_v462_media_read_indexes.sql').toString('utf8'));
    const after=await collect();
    assert.match(JSON.stringify(before.plan),/Seq Scan/);
    assert.match(JSON.stringify(after.plan),/v462_dealer_media_listing_order/);
    assert.equal(Number((await db.query('SELECT count(*) FROM public.auto_dealer_media')).rows[0].count),100000);
    report.scenarios.database100kMedia={before,after,measurement:'PostgreSQL EXPLAIN execution time; warmed sequential runs on same fixture'};
  }finally{await db.close();}
}
async function main() {
  for(const file of Object.keys(baselineBlobs)){old(file);report.candidateBlobs[file]=blobSha(current(file));}
  for(const file of ['backend/a-usta56/src/config/read-pool.ts','supabase/migrations/20261230233000_v462_media_read_indexes.sql','assets/homepage/mobile-preview-288.webp','assets/homepage/mobile-preview-576.webp'])report.candidateBlobs[file]=blobSha(current(file));
  await paired('web40CardSigning',web,(a,b)=>{assert.deepEqual(a,{calls:40,peak:40});assert.deepEqual(b,{calls:1,peak:1});});
  await paired('webSellerCache10Revisits',cache,(a,b)=>{assert.deepEqual(a,{calls:21,peak:1});assert.deepEqual(b,{calls:11,peak:1});});
  await paired('mobile10000LightStyles',mobile,(a,b)=>{assert.deepEqual(a,{flattenCalls:20000,identity:0});assert.deepEqual(b,{flattenCalls:0,identity:10000});});
  await paired('backend40OrdersEvidenceSigning',backend,(a,b)=>{assert.deepEqual(a,{calls:40,peak:40});assert.deepEqual(b,{calls:40,peak:4});});
  await database();
  const original=old('assets/homepage/mobile-preview.webp').length;
  assert.match(asText(true,'assets/homepage/homepage.js'),/mobile-preview\.webp/);
  assert.match(asText(false,'assets/homepage/homepage.js'),/mobile-preview-288\.webp/);
  assert.match(asText(false,'assets/homepage/homepage.js'),/mobile-preview-576\.webp/);
  const small=current('assets/homepage/mobile-preview-288.webp').length,large=current('assets/homepage/mobile-preview-576.webp').length;
  assert.ok(small<original/2&&large<original);
  report.scenarios.webStaticPreviewBytes={before:original,after288:small,after576:large};
  console.log(JSON.stringify(report,null,2));
}
main().catch(error=>{console.error(error);process.exitCode=1;});
