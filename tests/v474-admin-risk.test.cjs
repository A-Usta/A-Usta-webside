'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const code=read('assets/marketplace/listing-review-admin.js');
const uid='11111111-1111-4111-8111-111111111111',listing='22222222-2222-4222-8222-222222222222';
class Node{
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.hidden=false;this.disabled=false;this._text='';this.parent=null;this.value='';}
 get isConnected(){return this.tag==='root'||!!this.parent?.isConnected;}
 get textContent(){return this._text+this.children.map(c=>c.textContent).join('');}
 set textContent(s){this._text=String(s);this.children=[];}
 append(...nodes){for(const n of nodes){n.parent=this;this.children.push(n);}}
 prepend(n){n.parent=this;this.children.unshift(n);}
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
 const sb={auth:{getUser:async()=>({data:{user:user?{id:user}:null}}),getSession:async()=>({data:{session:user?{user:{id:user},access_token:'fixture'}:null}}),onAuthStateChange(cb){authCb=cb;}},from(){return {select(){return this},eq(){return this},maybeSingle:async()=>({data:{role:admin?'admin':'customer',is_active:admin}})}},async rpc(name,args){calls.push({name,args});if(name==='austa_admin_listing_review_queue')return {data:[]};if(name==='austa_admin_fraud_overview'){if(delayed)return await delayed;return {data:{accounts:[{account_id:uid,sessions_24h:8,reports_current_window:15}],payments:[{account_id:uid,records_24h:3,failed_24h:3,pending_24h:0,refunded_24h:0,reference_collision:true}],test_payments:[],listings:[{listing_source:'vehicle',listing_id:listing,report_count:3,suspected_report_count:1}]}};}if(name==='austa_admin_fraud_signals')return {data:[{report_count:3,suspected_report_count:1,price_drop_review:true,duplicate_vin_review:true}]};throw Error(name);}};
 const window={AUSTA_SUPABASE:sb},document={readyState:'complete',body:root,getElementById:id=>find(root,n=>n.id===id),createElement:t=>new Node(t)};
 vm.runInNewContext(code,{window,document,MutationObserver:class{observe(){}},setTimeout(){throw Error('unexpected retry');}});
 return {root,calls,logout(){user=null;authCb('SIGNED_OUT',null);},revoke(){admin=false;},delay(p){delayed=p;},button(label){return find(root,n=>n.tag==='button'&&n.textContent===label);}};
}
test('WEB admin risk panel is lazy, shows bounded separate review data and on-demand listing signals',async()=>{
 const f=fixture();await flush();
 assert.equal(f.calls.some(x=>x.name==='austa_admin_fraud_overview'),false);
 f.button('Risk panelini aç').onclick();await flush();
 assert.equal(f.calls.filter(x=>x.name==='austa_admin_fraud_overview').length,1);assert.equal(f.calls.find(x=>x.name==='austa_admin_fraud_overview').args.p_limit,25);
 assert.match(f.root.textContent,/Əsas ödəniş qeydləri/);assert.match(f.root.textContent,/Bank TEST əməliyyatları \(ayrıca\)/);assert.match(f.root.textContent,/təkrar provayder istinadı/);
 f.button('Risk siqnalları').onclick();await flush();assert.match(f.root.textContent,/VIN: yoxlanmalıdır/);
 f.button('Risk panelini bağla').onclick();assert.equal(f.root.textContent.includes(uid),false);
});
test('WEB denies non-admin and suppresses delayed response after sign-out',async()=>{
 const denied=fixture({active:false});await flush();assert.equal(denied.calls.length,0);assert.equal(denied.button('Risk panelini aç'),undefined);
 const f=fixture();await flush();let resolve;f.delay(new Promise(r=>{resolve=r;}));f.button('Risk panelini aç').onclick();await flush();f.logout();resolve({data:{accounts:[{account_id:uid}],payments:[],test_payments:[],listings:[]}});await flush();assert.equal(f.root.textContent.includes(uid),false);assert.equal(f.button('Risk panelini aç'),undefined);
});
test('MOBILE admin risk panel is integrated, uses read-only RPCs, and clears on auth departure',()=>{
 const m=read('mobile/src/components/ListingReviewAdmin.tsx');
 assert.match(m,/<FraudReviewPanel client=\{client\} owner=\{owner\}\/>/);
 const panel=m.slice(m.indexOf('function FraudReviewPanel'),m.indexOf('export function ListingReviewAdmin'));
 assert.match(panel,/await verify\(\);const r=await client.rpc\('austa_admin_fraud_overview',\{p_limit:25\}\);await verify\(\)/);
 assert.match(panel,/austa_admin_fraud_signals/);assert.match(panel,/s\?\.user.id!==owner[\s\S]*setData\(null\)/);
 assert.doesNotMatch(panel,/\.insert\(|\.update\(|\.delete\(|service_role|provider_payment_id|checkout_url/);
});
