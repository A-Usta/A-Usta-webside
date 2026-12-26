const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),cp=require('node:child_process');
const root=path.resolve(__dirname,'..'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const id='11111111-1111-4111-8111-111111111111';
const normalizeReviewedServiceUi=require('./helpers/v4224-service-flow-baseline.cjs').normalizeReviewedServiceUi;
function normalizeHistoricalServicePage(source){
  source=require('./helpers/homepage-baseline.cjs').normalizeV4252IndexDelta(source);
  source=require('./helpers/p2f1-baseline.cjs').normalize(require('./helpers/personal-account-baseline.cjs').normalize(normalizeReviewedServiceUi(require('./helpers/homepage-baseline.cjs').normalizeV4252IndexDelta(source))));
  source=require('./helpers/homepage-baseline.cjs').normalizeV4251IndexDelta(source);
  const approvedCreateDispatch=cp.execFileSync('git',['show','b36badbc5e4535975915bd0450435aa4fdb4b3d4:index.html'],{cwd:root,encoding:'utf8',maxBuffer:6e6});
  const start='async function createBackendServiceOrder(',end='function openProtected(';const currentStart=source.indexOf(start),currentEnd=source.indexOf(end,currentStart),baseStart=approvedCreateDispatch.indexOf(start),baseEnd=approvedCreateDispatch.indexOf(end,baseStart);
  assert(currentStart>=0&&currentEnd>currentStart&&baseStart>=0&&baseEnd>baseStart,'reviewed service create/dispatch wrapper boundaries');
  const current=source.slice(currentStart,currentEnd),baseline=approvedCreateDispatch.slice(baseStart,baseEnd);
  assert.equal(require('node:crypto').createHash('sha256').update(current).digest('hex'),'5d6218fd870ea1b46f30f031eddcb0e4b232ce41a9cf953a47551c91732bcb93','exact V4.22.4 service create/dispatch wrapper');
  source=source.replace(current,baseline);
  const formStart='function openProtected(',formEnd='function lockOldUstaUI(',currentFormStart=source.indexOf(formStart),currentFormEnd=source.indexOf(formEnd,currentFormStart),baseFormStart=approvedCreateDispatch.indexOf(formStart),baseFormEnd=approvedCreateDispatch.indexOf(formEnd,baseFormStart);
  assert(currentFormStart>=0&&currentFormEnd>currentFormStart&&baseFormStart>=0&&baseFormEnd>baseFormStart,'reviewed protected-service form boundaries');
  const currentForm=source.slice(currentFormStart,currentFormEnd),baselineForm=approvedCreateDispatch.slice(baseFormStart,baseFormEnd);
  assert.equal(require('node:crypto').createHash('sha256').update(currentForm).digest('hex'),'5664f6901b81d8c7f53844e74ccce130231c9af94798fe9b44b64848227a81ab','exact V4.22.4 protected form after selector removal');
  source=source.replace(currentForm,baselineForm);
  const legacyRoutingGuard="if(!b||b.closest('#austaAccountModal'))return;";
  const reviewedOrdersGuard="if(b.closest('#austaAccountModal')&&(b.matches('[data-page=\"orders\"],[data-order-view]')||/sifarişlərim|sifarislerim/i.test(b.innerText||b.textContent||'')))return;";
  if(source.includes(legacyRoutingGuard)){
    assert.equal(source.split(legacyRoutingGuard).length,2,'one exact V4.21 account click guard');
    source=source.replace(legacyRoutingGuard,'if(!b)return;');
  }
  if(source.includes(reviewedOrdersGuard)){
    assert.equal(source.split(reviewedOrdersGuard).length,2,'one exact V4.22 account-orders routing guard');
    source=source.replace(reviewedOrdersGuard,'');
  }
  const listingGuard="if(b.closest('#austaV153COverlay'))return;";
  if(source.includes(listingGuard)){
    assert.equal(source.split(listingGuard).length,2,'one exact V4.50 listing form routing guard');
    source=source.replace(listingGuard,'');
  }
  const clickStart=source.indexOf('function protectedClick(e)'),clickEnd=source.indexOf("\nwindow.addEventListener('click',protectedClick",clickStart);
  const clickBlock=source.slice(clickStart,clickEnd);
  assert.ok(clickStart>=0&&clickEnd>clickStart,'normalized protected click handler');
  assert.equal(clickBlock.split('if(!b)return;').length,2,'one normalized protected click target guard');
  return require('./helpers/homepage-baseline.cjs').normalizeV4252HomeGrouping(source,approvedCreateDispatch);
}
const reply=(body,status=200)=>({ok:status<400,status,json:async()=>body});
const offered={order_id:id,discovered_count:1,offered_count:1,skipped_count:0,assignments:[{order_id:id,status:'offered'}]};
function fixture({create=()=>reply({order:{id}},201),dispatch=()=>reply(offered),session=true,value='answer'}={}){
  const calls=[],result={innerHTML:''},button={disabled:false},target={querySelector:()=>null};
  const c={qs:[['Question','text']],name:'Usta çağır',N:String,E:s=>String(s).replace(/[<>&]/g,'_'),
    AUSTA_API_BASE:'https://isolated.invalid',crypto:{randomUUID:()=> '55555555-5555-4555-8555-555555555555'},FormData:class{get(){return value;}},
    selectedTariff:null,selectedEstimate:null,selectedQuantity:null,
    o:{querySelector:s=>s.startsWith('button')?button:result},
    window:{AUSTA_SUPABASE:{auth:{getUser:async()=>({data:{user:{id:'fixture-user'}}}),getSession:async()=>({data:{session:session?{access_token:'fixture-token'}:null}})}},AUSTA_LOCATION_CORE:{getCurrentPosition:async()=>({latitude:40,longitude:49})}},
    fetch:async(url,options)=>{calls.push({url,options});return url.endsWith('/dispatch')?dispatch():create();},console:{error(){}}};
  const start=html.indexOf('async function createBackendServiceOrder('),end=html.indexOf('function openProtected(name)',start);
  const setup=html.indexOf('let submitting=false;',end),marker="o.querySelector('form').onsubmit=",a=html.indexOf(marker,setup)+marker.length,b=html.indexOf('\n};',a);
  assert.ok(start>=0&&setup>end&&b>a);vm.createContext(c);
  vm.runInContext(html.slice(start,end)+html.slice(setup,a-marker.length)+';this.submit='+html.slice(a,b+2)+';',c);
  return {calls,result,button,submit:()=>c.submit({preventDefault(){},target})};
}
test('one create followed by one authenticated bodyless dispatch of returned UUID',async()=>{
  const f=fixture();await f.submit();assert.equal(f.calls.length,2);
  assert.equal(f.calls[0].url,'https://isolated.invalid/service-orders');assert.equal(f.calls[0].options.method,'POST');
  assert.notEqual(JSON.parse(f.calls[0].options.body).client_order_id,id);
  assert.equal(f.calls[1].url,'https://isolated.invalid/service-orders/'+id+'/dispatch');
  assert.equal(f.calls[1].options.method,'POST');assert.equal(f.calls[1].options.body,undefined);
  for(const call of f.calls)assert.equal(call.options.headers.Authorization,'Bearer fixture-token');
  assert.match(f.result.innerHTML,/Sifariş yaradıldı/);assert.match(f.result.innerHTML,/Ustalara təklif göndərildi/);
  assert.doesNotMatch(f.result.innerHTML,/✓.*qəbul edildi/);
});
test('definite creation rejection prevents dispatch and reports not created',async()=>{
  const f=fixture({create:()=>reply({error:'invalid'},400)});await f.submit();assert.equal(f.calls.length,1);assert.match(f.result.innerHTML,/Sifariş yaradılmadı/);
});
test('missing session prevents both requests',async()=>{const f=fixture({session:false});await f.submit();assert.equal(f.calls.length,0);assert.match(f.result.innerHTML,/Sifariş yaradılmadı/);});
test('no providers is distinct from offers',async()=>{const f=fixture({dispatch:()=>reply({order_id:id,discovered_count:0,offered_count:0,skipped_count:0,assignments:[]})});await f.submit();assert.match(f.result.innerHTML,/Hazırda uyğun usta tapılmadı/);assert.equal(f.calls.length,2);});
for(const status of [403,409,500])test('dispatch HTTP '+status+' preserves order and warns about partial offers',async()=>{
  const f=fixture({dispatch:()=>reply({},status)});await f.submit();assert.match(f.result.innerHTML,/Sifariş yaradıldı/);assert.match(f.result.innerHTML,/xəta ilə dayandı/);assert.match(f.result.innerHTML,/Bəzi təkliflər/);assert.equal(f.calls.length,2);
});
test('network failure leaves dispatch unknown without retry',async()=>{const f=fixture({dispatch:()=>{throw Error('lost response');}});await f.submit();await f.submit();assert.equal(f.calls.length,2);assert.match(f.result.innerHTML,/nəticəsi təsdiqlənmədi/);});
for(const body of [{...offered,order_id:'other'},{...offered,offered_count:'1'},{...offered,assignments:[]},{order_id:id,discovered_count:1,offered_count:0,skipped_count:1,assignments:[]}])test('unconfirmed dispatch DTO is conservative: '+JSON.stringify(body),async()=>{
  const f=fixture({dispatch:()=>reply(body)});await f.submit();assert.match(f.result.innerHTML,/nəticəsi təsdiqlənmədi/);assert.doesNotMatch(f.result.innerHTML,/Hazırda uyğun usta tapılmadı/);
});
test('malformed dispatch JSON is unknown',async()=>{const f=fixture({dispatch:()=>({ok:true,json:async()=>{throw Error('bad JSON');}})});await f.submit();assert.match(f.result.innerHTML,/nəticəsi təsdiqlənmədi/);});
for(const create of [()=>{throw Error('lost create');},()=>reply({},201),()=>reply({},500)])test('uncertain creation never dispatches or automatically recreates: '+String(create),async()=>{
  const f=fixture({create});await f.submit();await f.submit();assert.equal(f.calls.length,1);assert.match(f.result.innerHTML,/yaradılması təsdiqlənmədi/);assert.equal(f.button.disabled,true);
});
test('concurrent and repeated submit cannot duplicate create or dispatch',async()=>{
  let resolve;const pending=new Promise(r=>resolve=r);const f=fixture({create:()=>pending});const first=f.submit();await f.submit();assert.equal(f.button.disabled,true);resolve(reply({order:{id}},201));await first;await f.submit();assert.equal(f.calls.length,2);
});
test('validation performs no requests and reenables submit',async()=>{const f=fixture({value:''});await f.submit();assert.equal(f.calls.length,0);assert.equal(f.button.disabled,false);assert.match(f.result.innerHTML,/Bütün sualları/);});
test('legacy form and F1 acceptance/evidence region stay byte-identical',()=>{
  const base=cp.execFileSync('git',['show','b36badbc5e4535975915bd0450435aa4fdb4b3d4:index.html'],{cwd:root,encoding:'utf8',maxBuffer:6e6});
  const normalized=normalizeHistoricalServicePage(html);
  const prefix=s=>s.slice(0,s.indexOf('<script id="austa-v55-protected-service-forms">'));
  assert.equal(prefix(normalized),prefix(base));
  const tail=s=>s.slice(s.indexOf('<!-- =========================================================\n     A-USTA REAL PROVIDER SERVICE ORDER FLOW'));
  const baselineTail=require('./helpers/homepage-baseline.cjs').normalizeV4252IndexDelta(base);
  assert.equal(tail(normalized),tail(baselineTail));
});

test('historical normalization allows exact hotfix only; removed dispatch is detected',()=>{
  const normalize=require('./helpers/p2f1-baseline.cjs').normalize;
  const base=cp.execFileSync('git',['show','b36badbc5e4535975915bd0450435aa4fdb4b3d4:index.html'],{cwd:root,encoding:'utf8',maxBuffer:6e6});
  assert.equal(normalizeHistoricalServicePage(html),require('./helpers/homepage-baseline.cjs').normalizeV4252IndexDelta(base));
  assert.throws(()=>normalize(html.replace('const dispatchOutcome=await dispatchProtectedServiceOrder(backendResult.order.id);',"const dispatchOutcome='none';")),/exact P2.F1 protected-form scope/);
});

test('V4.50 repair condition stays in listing form while genuine service dispatch works',()=>{
 const start=html.indexOf('function protectedClick(e)'),end=html.indexOf("\nwindow.addEventListener('click',protectedClick",start);
 const calls=[];const sandbox={N:x=>String(x).toLowerCase(),route:x=>/təmir|usta çağır/i.test(x)?'repair':null,openProtected:name=>calls.push(name)};
 vm.runInNewContext(html.slice(start,end),sandbox);
 const click=(inside,text)=>{const b={closest:selector=>inside&&selector==='#austaV153COverlay'?b:null,matches:()=>false,textContent:text,dataset:{}};let prevented=false,stopped=false;sandbox.protectedClick({target:{closest:()=>b},preventDefault(){prevented=true;},stopImmediatePropagation(){stopped=true;}});return {prevented,stopped};};
 assert.deepEqual(click(true,'Təmir olunub'),{prevented:false,stopped:false});assert.deepEqual(calls,[]);
 assert.deepEqual(click(false,'Usta çağır'),{prevented:true,stopped:true});assert.deepEqual(calls,['repair']);
});
