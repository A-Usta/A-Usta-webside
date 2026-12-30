const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),cp=require('node:child_process');
const {fixture:base,flush,deferred,moduleSource,block,html}=require('./helpers/listing-detail-fixture.cjs');
const mutations={
 status:["if(!c.config.statuses.includes(data.status)||data.status!=='active'&&!owner)return null;","if(false)return null;"],
 cache:["const {data,error}=await c.client.from(c.config.table).select('*').eq('id',c.id).maybeSingle();check(c);","const data=window.AUSTA_MY_REAL_LISTINGS?.[0],error=null;check(c);"],
 source:[" if(!own(sources,source)||"," source='vehicle';if(!own(sources,source)||"],
 generic:["return rows;\n}\n\nfunction detailInformation", "return Object.entries(item).filter(([,v])=>typeof v==='string');\n}\n\nfunction detailInformation"],
 promotion:["window.AUSTA_PROMOTION_V157?.open(management(found.listing),type)","window.__unprotectedPromotion?.(management(found.listing),type)"],
 revision:["c.revision===revision&&","true&&"],
 delete:["await window.AUSTA_MY_LISTINGS_V156.delete(realItem);","await window.AUSTA_SUPABASE.from(realItem.__austa_table).delete().eq('id',realItem.id);"],
 owner:["const owner=Boolean(c.user&&data.owner_id===c.user.id);","const owner=false;"]
};
function fixture(){const m=process.env.P16_MUTATION;let source=moduleSource,render=block;if(m){const [a,b]=mutations[m];if(source.includes(a))source=source.replace(a,b);else {assert.ok(render.includes(a));render=render.replace(a,b);}}const f=base({moduleSource:source,block:render});f.window.__unprotectedPromotion=()=>f.state.promoted.push('UNPROTECTED');return f;}
const sources=['vehicle','marketplace','service_provider','auto_dealer'];
for(const source of sources){
 test(`${source}: public active uses fresh parent before media and mounts actual detail without legacy sections`,async()=>{const f=fixture();assert.equal(await f.open(source),true);assert.equal(f.state.ops[0].single,true);assert.equal(f.state.ops[1].single,false);assert.equal(f.state.ops[2].single,true);assert.doesNotMatch(f.markup(),/ELAN MƏLUMATI|YERLƏŞMƏ/);assert.equal(f.page().attrs.role,'dialog');});
 for(const status of ['draft','sold','rented','archived','inactive','unknown'])test(`${source}: public ${status} neutral before media`,async()=>{const f=fixture();assert.equal(await f.open(source,{status,title:'SECRET',phone:'PRIVATE'}),false);assert.match(f.markup(),/artıq əlçatan deyil/);assert.doesNotMatch(f.markup(),/SECRET|PRIVATE|owner/);assert.equal(f.state.ops.length,1);});
 const statuses=source==='vehicle'?['draft','active','sold','rented','archived']:source==='marketplace'?['draft','active','sold','inactive','archived']:['draft','active','inactive','archived'];
 for(const status of statuses)test(`${source}: fresh owner ${status} detail`,async()=>{const f=fixture();f.state.user='owner';assert.equal(await f.open(source,{status}),true);assert.equal(f.page().querySelector('[data-austa-final-owner]').hidden,false);if(status!=='active')assert.equal(f.page().querySelector('[data-owner-vip]').hidden,true);if(['draft','inactive'].includes(status))assert.ok(!f.markup().includes('data-owner-lifecycle='));});
 test(`${source}: owner unknown status denied`,async()=>{const f=fixture();f.state.user='owner';assert.equal(await f.open(source,{status:'unknown'}),false);});
 test(`${source}: foreign auth never sees non-active`,async()=>{const f=fixture();f.state.user='foreign';assert.equal(await f.open(source,{status:'archived'}),false);assert.equal(f.state.ops.length,2);});
}
test('cached active never bypasses authoritative archived parent',async()=>{const f=fixture();f.window.AUSTA_MY_REAL_LISTINGS=[{id:'listing',owner_id:'owner',status:'active',listing_type:'sale',title:'STALE'}];assert.equal(await f.open('vehicle',{status:'archived'}),false);assert.equal(f.state.ops[0].table,'austa_public_listing_feed');assert.ok(!f.markup().includes('STALE'));});
for(const source of ['vehicle_listings','seller_profiles','__proto__','constructor','provider','dealer','unknown'])test('untrusted source denied: '+source,async()=>{const f=fixture();assert.equal(await f.api.open('listing',source),false);assert.equal(f.state.ops.length,0);});
test('invalid source also fails closed through lookup API',async()=>{const f=fixture();await assert.rejects(f.api.lookup('listing','vehicle_listings'));assert.equal(f.state.ops.length,0);});
for(const [source,extra] of [['vehicle',{listing_type:'service'}],['marketplace',{category:'__proto__'}],['service_provider',{provider_type:'dealer'}]])test(source+': fresh subtype invalid rejected',async()=>{const f=fixture();assert.equal(await f.open(source,extra),false);assert.equal(f.state.ops.length,1);});
test('explicit category mismatch denied',async()=>{const f=fixture();f.row('vehicle');assert.equal(await f.api.open('listing','vehicle','rent'),false);});
test('open A pending then B finishes then A resolves cannot replace B',async()=>{const f=fixture(),wait=deferred();f.row('vehicle',{id:'A',title:'OLD'});f.row('vehicle',{id:'B',title:'NEW'});let once=true;f.state.beforeRead=async op=>{if(once&&op.filters.find(([key])=>key==='id')?.[1]==='A'){once=false;await wait.promise;}};const a=f.api.open('A');await flush();await f.api.open('B');wait.resolve();assert.equal(await a,false);assert.match(f.markup(),/NEW/);assert.doesNotMatch(f.markup(),/OLD/);});
for(const stage of ['parent','media','seller'])for(const next of [null,'B'])test(`${stage}: auth change ${next||'logout'} invalidates completion`,async()=>{const f=fixture(),wait=deferred();f.state.user='owner';f.row('vehicle',{seller_profile_id:'seller'});let once=true;const pause=async()=>{if(once){once=false;await wait.promise;}};if(stage==='parent')f.state.beforeRead=pause;if(stage==='media'){f.state.media.listing_media=[{id:'m',listing_id:'listing',storage_path:'owner/listing/a',media_type:'image',sort_order:0}];f.state.beforeSign=pause;}if(stage==='seller')f.state.beforeSeller=pause;const request=f.api.open('listing');await flush();await f.auth(next);wait.resolve();assert.equal(await request,false);assert.equal(f.page(),null);});
test('detached mount cannot accept owner click or stale async result',async()=>{const f=fixture();f.state.user='owner';await f.open();const page=f.page(),button=page.querySelector('[data-owner-edit]');page.remove();await page.emit('click',{target:button});assert.equal(f.state.edited.length,0);});
test('client replacement rejects late lookup',async()=>{const f=fixture(),wait=deferred();f.row('vehicle');f.state.beforeRead=()=>wait.promise;const p=f.api.open('listing');await flush();f.window.AUSTA_SUPABASE={};wait.resolve();assert.equal(await p,false);assert.equal(f.page(),null);});
test('fresh status change during hydration is denied at final re-read',async()=>{const f=fixture();const row=f.row('vehicle');f.state.beforeRead=op=>{if(!op.single)row.status='archived';};assert.equal(await f.api.open('listing'),false);assert.match(f.markup(),/artıq əlçatan deyil/);});
test('source-aware URLs, raw tables rejected, legacy id-only Vehicle supported',async()=>{const f=fixture();assert.match(f.api.url('listing','marketplace'),/listing=listing&source=marketplace/);assert.throws(()=>f.api.url('listing','marketplace_listings'));f.row('vehicle');f.location.href='https://a-usta.test/?listing=listing';assert.equal(await f.api.openLink(),true);assert.equal(f.state.ops[0].table,'austa_public_listing_feed');await f.api.share('listing','service_provider','Title');assert.match(f.state.shared,/source=service_provider/);});
test('close Escape stops videos and returns focus',async()=>{const f=fixture();const prior=new f.Element('button');prior.isConnected=true;f.document.activeElement=prior;await f.open();const p=f.page();p.innerHTML+='<video></video>';const v=p.querySelector('video');await p.emit('keydown',{key:'Escape'});assert.equal(f.page(),null);assert.equal(v.paused,true);assert.equal(f.document.activeElement,prior);assert.equal(f.document.body.style.overflow,'');});
for(const category of ['service','usta','dealer'])test(category+': explicit whitelist prevents raw internal and private scalar leakage',async()=>{const f=fixture();await f.open(category==='dealer'?'auto_dealer':'service_provider',{provider_type:category,dealer_name:'Business',name:'Service Business',contact_name:'Contact',specialty:'İxtisas',services:'Təmir',rating:'PRIVATE_RATING',latitude:'PRIVATE_COORD',verified_by:'PRIVATE_REVIEWER',private_note:'PRIVATE_UNKNOWN',credit_available:true});assert.doesNotMatch(f.markup(),/PRIVATE_|rating|latitude|verified_by|private_note/);assert.doesNotMatch(f.markup(),/>true<|>false</);});
test('Vehicle N/A hidden, Rent deposit and canonical contact preserved',async()=>{const f=fixture();await f.open('vehicle',{listing_type:'rent',engine:'N/A',deposit:0,contact_name:'Real Contact',name:'WRONG',daily_price:20,rental_type:'Günlük'});assert.doesNotMatch(f.markup(),/N\/A|WRONG/);assert.match(f.markup(),/0 AZN/);assert.match(f.markup(),/Real Contact/);assert.match(f.markup(),/20 ₼/);assert.match(f.markup(),/\/ gün/);});
test('business identity differs from contact and all strings escaped',async()=>{const f=fixture();await f.open('service_provider',{name:'Business <script>',phone:'123',details:{owner_name:'Contact <img>',brands:'BMW',unknown:'PRIVATE'}});assert.match(f.markup(),/Business &lt;script&gt;/);assert.match(f.markup(),/Contact &lt;img&gt;/);assert.doesNotMatch(f.markup(),/PRIVATE|Mesaj yaz|WhatsApp/);});
test('fresh safe professional identity rendered separately, only supported dealer page offered',async()=>{const f=fixture();f.state.profile={id:'seller',display_name:'<Dealer>',business_type:'dealer',status:'active',verification_status:'verified',official_status:'none',owner_id:'PRIVATE',verified_by:'PRIVATE'};await f.open('vehicle',{seller_profile_id:'seller',contact_name:'Contact'});const seller=f.page().querySelector('[data-professional-seller]');assert.match(seller.innerHTML,/&lt;Dealer&gt;/);assert.match(seller.innerHTML,/Təsdiqlənmiş/);assert.doesNotMatch(seller.innerHTML,/Rəsmi|PRIVATE/);assert.equal(seller.children[0].textContent,'Satıcının səhifəsi');assert.ok(f.state.ops.some(o=>o.operation==='seller'));});
test('owner edit canonical path and no managed-status mutation',async()=>{const f=fixture();f.state.user='owner';await f.open('vehicle',{status:'archived'});await f.click('[data-owner-edit]');assert.equal(f.state.edited.length,1);assert.equal(f.state.edited[0].__austa_source,'vehicle');assert.equal(f.state.edited[0].status,'archived');assert.ok(!f.state.ops.some(o=>o.operation==='update'));});
test('owner delete must invoke Storage-aware existing delete path',async()=>{const f=fixture();f.state.user='owner';await f.open();await f.click('[data-owner-delete]');assert.equal(f.state.deleted.length,1);assert.ok(f.state.ops.some(o=>o.operation==='storage-aware-delete'));});
test('non-active legacy promotion cannot bypass P1.5 final authority',async()=>{const f=fixture();f.state.user='owner';f.row('vehicle',{status:'archived'});await f.api.promote('listing','vehicle','vip');assert.equal(f.state.promoted.length,0);assert.ok(f.state.ops.some(o=>o.operation==='promotion-authority'));});
test('active canonical promotion still works through P1.5 authority',async()=>{const f=fixture();f.state.user='owner';f.row('vehicle');await f.api.promote('listing','vehicle','vip');assert.deepEqual(f.state.promoted,['vip']);});
test('canonical gallery retains video-first and cover-first signed images, discards parent URL fallbacks',async()=>{const f=fixture();f.state.media.listing_media=[{id:'1',listing_id:'listing',storage_path:'ordinary',media_type:'image',is_cover:false,sort_order:0},{id:'2',listing_id:'listing',storage_path:'cover',media_type:'image',is_cover:true,sort_order:1},{id:'3',listing_id:'listing',storage_path:'clip',media_type:'video',sort_order:2}];await f.open('vehicle',{video_path:'data:PRIVATE',image_paths:['https://evil.test/PRIVATE']});const main=f.page().querySelector('[data-austa-final-main-media]');assert.match(main.innerHTML,/<video/);assert.match(main.innerHTML,/signed.test\/clip/);const thumbs=f.page().querySelector('[data-austa-final-thumbs]');assert.ok(thumbs.innerHTML.indexOf('signed.test/cover')<thumbs.innerHTML.indexOf('signed.test/ordinary'));assert.doesNotMatch(main.innerHTML+thumbs.innerHTML,/PRIVATE|evil.test/);});
test('P1.3 gallery implementation remains byte-identical',()=>{const original=cp.execFileSync('git',['show','HEAD:index.html'],{encoding:'utf8',maxBuffer:1e7});const part=s=>s.slice(s.indexOf('async function mediaGallery(item,page)'),s.indexOf('async function hydrateSimilarImages(',s.indexOf('async function mediaGallery(item,page)')));assert.equal(part(html),part(original));});
if(!process.env.P16_MUTATION)test('eight dedicated mutations each fail their behavioral boundary',()=>{const targets={status:'vehicle: owner unknown status denied',cache:'cached active never',source:'invalid source also',generic:'service: explicit whitelist',promotion:'non-active legacy promotion',revision:'newer open pending',delete:'owner delete must',owner:'vehicle: fresh owner draft'};for(const [key,pattern] of Object.entries(targets)){const env={...process.env,P16_MUTATION:key};delete env.NODE_TEST_CONTEXT;const result=cp.spawnSync(process.execPath,['--test','--test-name-pattern='+pattern,__filename],{env,encoding:'utf8'});assert.match(result.stdout+result.stderr,/(?:fail [1-9]|not ok)/,key+' mutation escaped');assert.match(result.stdout+result.stderr,/AssertionError/,key);}});
test('deleted row is neutral and never hydrates',async()=>{const f=fixture();assert.equal(await f.api.open('deleted'),false);assert.match(f.markup(),/artıq əlçatan deyil/);assert.equal(f.state.ops.length,1);});
test('My Listings Bax calls canonical resolver for source-valid owner non-active',async()=>{const f=fixture();f.state.user='owner';f.row('service_provider',{status:'inactive'});const a=html.indexOf('async function austaMyView(item) {'),b=html.indexOf('/* ------------------------------------------------------------\n   EDIT',a);require('node:vm').runInContext(html.slice(a,b),f.c);await f.c.austaMyView({id:'listing',__austa_source:'service_provider',__austa_table:'evil',status:'active'});assert.match(f.markup(),/Aktiv deyil/);assert.equal(f.state.ops[0].table,'service_provider_listings');assert.ok(f.state.ops[0].filters.some(([key,id])=>key==='owner_id'&&id==='owner'));});
test('detail lifecycle delegates semantic action to P1.5, then reopens authoritative row',async()=>{const f=fixture();f.state.user='owner';const row=f.row('vehicle');const original=f.window.AUSTA_MY_LIFECYCLE;let calls=0;f.window.AUSTA_MY_LIFECYCLE={...original,async transition(item,action){assert.equal(action,'archive');assert.equal(item.__austa_source,'vehicle');calls++;row.status='archived';}};await f.api.open('listing');await f.click('[data-owner-lifecycle="archive"]');assert.equal(calls,1);assert.match(f.markup(),/Arxivdə/);});
test('replacement mount during pending lookup remains untouched',async()=>{const f=fixture(),wait=deferred();f.row('vehicle');f.state.beforeRead=()=>wait.promise;const p=f.api.open('listing');await flush();const replacement=new f.Element();replacement.id='austaFinalListingPage';replacement.innerHTML='NEW MOUNT';f.document.body.appendChild(replacement);wait.resolve();assert.equal(await p,false);assert.equal(f.page(),replacement);assert.equal(f.markup(),'NEW MOUNT');});
for(const stage of ['media','seller'])test('late A '+stage+' cannot overwrite mounted B',async()=>{const f=fixture(),wait=deferred();f.row('vehicle',{id:'A',title:'OLD',seller_profile_id:'seller'});f.row('vehicle',{id:'B',title:'NEW'});let once=true;const pause=async()=>{if(once){once=false;await wait.promise;}};if(stage==='media'){f.state.media.listing_media=[{id:'m',listing_id:'A',storage_path:'a',media_type:'image'}];f.state.beforeSign=pause;}else f.state.beforeSeller=pause;const a=f.api.open('A');await flush();await f.api.open('B');wait.resolve();assert.equal(await a,false);assert.match(f.markup(),/NEW/);assert.doesNotMatch(f.markup(),/OLD/);});
test('scoped mobile single column and text wrapping do not change gallery behavior',()=>{const css=html.match(/<style id="austa-p16-detail-css">([\s\S]*?)<\/style>/)[1];assert.match(css,/@media\(max-width:650px\)/);assert.match(css,/grid-template-columns:minmax\(0,1fr\)/);assert.match(css,/overflow-wrap:anywhere/);});

test('newer open pending rejects older completion before either has mounted',async()=>{const f=fixture(),aWait=deferred(),bWait=deferred();f.row('vehicle',{id:'A',title:'OLD'});f.row('vehicle',{id:'B',title:'NEW'});f.state.beforeRead=op=>{const id=op.filters.find(([key])=>key==='id')?.[1];return id==='A'?aWait.promise:id==='B'?bWait.promise:undefined;};const a=f.api.open('A');await flush();const b=f.api.open('B');await flush();aWait.resolve();const aResult=await a,pageAfterA=f.page();bWait.resolve();const bResult=await b;assert.equal(aResult,false);assert.equal(pageAfterA,null);assert.equal(bResult,true);assert.match(f.markup(),/NEW/);});

test('performance: independent media and verified seller reads overlap; final parent recheck remains mandatory',async()=>{
 const f=fixture(),wait=deferred();const row=f.row('vehicle',{seller_profile_id:'seller'});
 f.state.media.listing_media=[{id:'m',listing_id:'listing',storage_path:'cover',media_type:'image',is_cover:true}];
 f.state.beforeSign=()=>wait.promise;
 const opening=f.api.open('listing');await flush();
 assert.ok(f.state.signed.length>0);assert.ok(f.state.ops.some(op=>op.operation==='seller'));
 assert.equal(f.page(),null,'no unverified presentation before the final check');
 row.status='archived';wait.resolve();
 assert.equal(await opening,false);assert.match(f.markup(),/artıq əlçatan deyil/);
});
test('performance: presentation reuses only the exact mounted authorized context and never grants action authority',async()=>{
 const f=fixture();await f.open('vehicle');const page=f.page(),before=f.state.ops.length;
 assert.equal(f.api.presentation(page,'listing','vehicle')?.listing.id,'listing');
 assert.equal(f.state.ops.length,before,'presentation avoids a duplicate network lookup');
 assert.equal(f.api.presentation(page,'other','vehicle'),null);
 assert.equal(f.api.presentation(page,'listing','marketplace'),null);
 f.api.close();assert.equal(f.api.presentation(page,'listing','vehicle'),null);
 assert.equal(await f.api.lookup('listing','vehicle')!==null,true,'fresh lookups remain available for actions');
});

test('performance: authenticated presentation is invalidated on account change',async()=>{
 const f=fixture();f.state.user='owner';await f.open('vehicle');const page=f.page();
 assert.ok(f.api.presentation(page,'listing','vehicle'));await f.auth('foreign');
 assert.equal(f.api.presentation(page,'listing','vehicle'),null);
 assert.equal(f.page(),null);
});

test('standalone route immediately hides Home while an authorized detail is loading',async()=>{
 const f=fixture(),classes=new Set();f.document.documentElement={classList:{add:x=>classes.add(x),remove:x=>classes.delete(x)}};
 f.Element.prototype.append=function(...nodes){nodes.forEach(node=>this.appendChild(node));};
 f.row('vehicle');f.location.href='https://a-usta.test/?listing=listing&source=vehicle&austa_detail=1';
 const wait=deferred();f.state.beforeRead=()=>wait.promise;
 const opened=f.api.openLink();await flush();
 assert.ok(classes.has('austa-detail-pending'));assert.ok(f.document.getElementById('austaDetailLoading'));assert.equal(f.page(),null);
 wait.resolve();assert.equal(await opened,true);assert.ok(f.page());assert.equal(f.document.getElementById('austaDetailLoading'),null);assert.equal(classes.has('austa-detail-pending'),false);
});
test('a slow standalone read becomes retryable and cannot mount a stale result',async()=>{
 const f=fixture(),classes=new Set(),timers=[];f.document.documentElement={classList:{add:x=>classes.add(x),remove:x=>classes.delete(x)}};
 f.Element.prototype.append=function(...nodes){nodes.forEach(node=>this.appendChild(node));};
 f.c.setTimeout=(callback,ms)=>{if(ms===25000)timers.push(callback);return timers.length;};
 f.row('vehicle');f.location.href='https://a-usta.test/?listing=listing&source=vehicle&austa_detail=1';
 const wait=deferred();f.state.beforeRead=()=>wait.promise;const opened=f.api.openLink();await flush();
 assert.equal(timers.length,1);timers[0]();const pending=f.document.getElementById('austaDetailLoading');
 assert.equal(pending.children[0].textContent,'Elan yüklənmədi');assert.equal(pending.children[2].hidden,false);
 wait.resolve();assert.equal(await opened,false);assert.equal(f.page(),null);
});

test('owner sees moderation status and exact rejection reason; foreign sessions cannot see pending/rejected',async()=>{
 for(const [status,message] of [['pending','Elan yoxlama üçün gözləmədədir.'],['rejected','Şəkildə avtomobil görünmür.'],['active',null]]){
  const f=fixture();f.state.user='owner';f.state.reviews=[{source:'vehicle_listings',listing_id:'listing',reason:'Şəkildə avtomobil görünmür.'}];
  assert.equal(await f.open('vehicle',{status}),true);
  const notice=f.page().children.find(el=>el.attrs.role==='status');
  if(message){assert.ok(notice,'owner status notice mounted');assert.ok(notice.textContent.includes(message));}else assert.equal(notice,undefined,'active listing has no status notice');
  const other=fixture();other.state.user='foreign';assert.equal(await other.open('vehicle',{status}),status==='active');
  assert.equal(other.page().children.some(el=>el.attrs.role==='status'),false);
  assert.equal(other.state.ops.some(op=>op.name==='austa_my_listing_reviews'),false);
 }
});
