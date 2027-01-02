'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const code=read('assets/marketplace/listing-review-admin.js');
const uid='11111111-1111-4111-8111-111111111111',listing='22222222-2222-4222-8222-222222222222';
class Node{
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.hidden=false;this.disabled=false;this._text='';this.parent=null;this.value='';this.style={};}
 get isConnected(){return this.tag==='root'||!!this.parent?.isConnected;}
 get textContent(){return this._text+this.children.map(c=>c.textContent).join('');}
 set textContent(s){this._text=String(s);this.children=[];}
 append(...nodes){for(const n of nodes){n.parent=this;this.children.push(n);}}
 prepend(...nodes){for(const n of nodes)n.parent=this;this.children.unshift(...nodes);}
 remove(){if(this.parent){this.parent.children=this.parent.children.filter(x=>x!==this);this.parent=null;}}
 replaceChildren(...nodes){for(const n of this.children)n.parent=null;this.children=[];this._text='';this.append(...nodes);}
 setAttribute(k,v){this[k]=v;}
}
const find=(n,p)=>p(n)?n:n.children.map(c=>find(c,p)).find(Boolean);
const flush=async()=>{for(let i=0;i<5;i++)await new Promise(r=>setImmediate(r));};
function fixture({active=true}={}){
 let user=uid,admin=active,authCb,delayed;
 const root=new Node('root'),page=new Node('section');page.id='austa-admin-kyc';root.append(page);
 const calls=[];
 const sb={auth:{getUser:async()=>({data:{user:user?{id:user}:null}}),getSession:async()=>({data:{session:user?{user:{id:user},access_token:'fixture'}:null}}),onAuthStateChange(cb){authCb=cb;}},from(){return {select(){return this},eq(){return this},maybeSingle:async()=>({data:{role:admin?'admin':'customer',is_active:admin}})}},async rpc(name,args){calls.push({name,args});if(name==='austa_admin_business_analytics'){if(delayed)return await delayed;return {data:analytics(args.p_days)};}if(name==='austa_admin_listing_review_queue')return {data:[]};if(name==='austa_admin_fraud_overview'){if(delayed)return await delayed;return {data:{accounts:[{account_id:uid,sessions_24h:8,reports_current_window:15}],payments:[{account_id:uid,records_24h:3,failed_24h:3,pending_24h:0,refunded_24h:0,reference_collision:true}],test_payments:[],listings:[{listing_source:'vehicle',listing_id:listing,report_count:3,suspected_report_count:1}]}};}if(name==='austa_admin_fraud_signals')return {data:[{report_count:3,suspected_report_count:1,price_drop_review:true,duplicate_vin_review:true}]};throw Error(name);}};
 const window={AUSTA_SUPABASE:sb},document={readyState:'complete',body:root,getElementById:id=>find(root,n=>n.id===id),createElement:t=>new Node(t)};
 vm.runInNewContext(code,{window,document,MutationObserver:class{observe(){}},setTimeout(){throw Error('unexpected retry');}});
 return {root,calls,logout(){user=null;authCb('SIGNED_OUT',null);},revoke(){admin=false;},delay(p){delayed=p;},button(label){return find(root,n=>n.tag==='button'&&n.textContent===label);}};
}
function analytics(n){const totals={accounts:3,listings:4,orders:2,completed_orders:1,cancelled_orders:1,sellers:2,verified_sellers:1,paid_promotions:2,promotion_minor:1801,sandbox_checkouts:1};return {period_days:n,timezone:'Asia/Baku',totals,daily:Array.from({length:n},()=>({...totals,day:'2027-01-02'})),business_types:{dealer:1},listing_sources:{vehicle:1}};}
test('WEB analytics is lazy, renders money separately and clears on close',async()=>{
 const f=fixture();await flush();assert.equal(f.calls.some(x=>x.name==='austa_admin_business_analytics'),false);
 f.button('Analitika panelini aç').onclick();await flush();assert.equal(f.calls.find(x=>x.name==='austa_admin_business_analytics').args.p_days,30);
 assert.match(f.root.textContent,/18\.01/);assert.match(f.root.textContent,/Bank TEST qeydləri \(ayrıca\)/);
 const periods=find(f.root,n=>n['aria-label']==='Analitika dövrü');periods.value='7';periods.onchange();await flush();assert.equal(f.calls.filter(x=>x.name==='austa_admin_business_analytics').at(-1).args.p_days,7);
 f.button('Analitika panelini bağla').onclick();assert(!f.root.textContent.includes('18.01'));
});
test('WEB denies ordinary users and discards pending analytics after logout',async()=>{
 const denied=fixture({active:false});await flush();assert.equal(denied.button('Analitika panelini aç'),undefined);
 const f=fixture();await flush();let resolve;f.delay(new Promise(r=>{resolve=r;}));f.button('Analitika panelini aç').onclick();await flush();f.logout();resolve({data:analytics(30)});await flush();assert(!f.root.textContent.includes('18.01'));assert.equal(f.button('Analitika panelini aç'),undefined);
});
test('MOBILE active-admin analytics integration, period and logout protections',()=>{
 const m=read('mobile/src/components/ListingReviewAdmin.tsx');assert.match(m,/<BusinessAnalyticsPanel key=\{owner\} client=\{client\} owner=\{owner\}\/>/);
 const p=m.slice(m.indexOf('function BusinessAnalyticsPanel'),m.indexOf('export function ListingReviewAdmin'));
 assert.match(p,/await verify\(\);const r=await client.rpc\('austa_admin_business_analytics',\{p_days:period\}\);await verify\(\)/);
 assert.match(p,/s\?\.user.id!==owner\)\{reset\(\);setOpen\(false\)/);
 assert.match(p,/snapshot\?\.client===client&&snapshot.owner===owner\?snapshot.data:null/);
 assert.doesNotMatch(p,/useEffect\(\(\)=>\{reset\(\)/);
 assert.doesNotMatch(p,/\.insert\(|\.update\(|\.delete\(|service_role/);
});
