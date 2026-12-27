'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const js=fs.readFileSync(path.join(root,'assets/marketplace/listing-detail-v36.js'),'utf8');
const mobile=fs.readFileSync(path.join(root,'mobile/src/components/MarketplaceScreens.tsx'),'utf8');
// Minimal DOM adapter exercising the production functions without network or browser.
class El {
 constructor(tag='div',cls='',content=''){this.tag=tag;this.className=cls;this.textContent=content;this.children=[];this.style={};this.hidden=false;}
 append(...nodes){for(const node of nodes){node.parent=this;this.children.push(node);}}
 prepend(node){node.parent=this;this.children.unshift(node);}
 remove(){if(this.parent){const p=this.parent;p.children.splice(p.children.indexOf(this),1);this.parent=null;}}
 after(node){const p=this.parent;if(p){node.parent=p;p.children.splice(p.children.indexOf(this)+1,0,node);}}
 replaceWith(node){this.after(node);this.remove();}
 matches(selector){return selector.startsWith('.')?this.className.split(' ').includes(selector.slice(1)):selector.startsWith('[')?this[selector.slice(1,-1)]!==undefined:this.tag===selector;}
 querySelectorAll(selector){return this.children.flatMap(n=>[...(n.matches(selector)?[n]:[]),...n.querySelectorAll(selector)]);}
 querySelector(selector){return this.querySelectorAll(selector)[0]||null;}
 closest(selector){return this.matches(selector)?this:this.parent?.closest(selector);}
 get childElementCount(){return this.children.length;}
 setAttribute(k,v){this[k]=v;}
 addEventListener(event,fn){this[event]=fn;}
}
function setup(profile, rows=[], error=null){
 const page=new El(),main=new El('main','austa-final-main'),side=new El('aside','austa-final-side-card');
 const title=new El('h1','austa-final-title','Company'),price=new El('div','austa-v36-price-line','100 AZN'),seller=new El('div','austa-v4264-seller'),name=new El('span','austa-final-seller','Seller'),message=new El('button','austa-final-message'),similar=new El('section','austa-final-similar'),gallery=new El('div','austa-final-gallery');
 seller.append(name);side.append(price,seller,message);main.append(title,gallery,similar);page.append(main,side);
 const query={select(){return this},eq(key,val){filters.push([key,val]);return this},order(){return this},limit(){return Promise.resolve({data:rows,error,count:rows.length})}};
 const filters=[],rendered=[],opened=[];
 const context={window:{AUSTA_SUPABASE:{auth:{getSession:async()=>({data:{session:{user:{id:'customer'}}}})},rpc:async(name)=>name==='austa_get_public_business_cabinet'?{data:profile?[profile]:[]}:{data:[]},from:()=>query},AUSTA_LISTING_CARDS:{content:()=>({title:'Məhsul'}),render:(_,row)=>{rendered.push(row.id);return row.id}},AUSTA_SELLER_PAGE:{hydrateCards:async()=>{},open:(...args)=>opened.push(args)},AUSTA_LISTING_DETAIL:{close:()=>{}}},document:{createElement:tag=>new El(tag)},actionButton:(title,attrs)=>{const b=new El('button',attrs.class,title);for(const [k,v] of Object.entries(attrs))b.setAttribute(k,v);return b;}};
 const rental=vm.runInNewContext(js.slice(js.indexOf('async function installRentalBooking('),js.indexOf('function installSellerChat('))+';installRentalBooking',context);
 const methods=vm.runInNewContext(js.slice(js.indexOf('const businessCategories='),js.indexOf('async function enhance(page)'))+';({productOnlySpecs,installBusinessPanel})',context);
 return {page,main,side,title,message,filters,rendered,opened,...methods,installRentalBooking:rental,c:{source:'vehicle',valid:()=>true}};
}
function spec(root,label,value){const section=new El('section','austa-final-info-section'),grid=new El('div','austa-v36-spec-table'),row=new El('div','austa-v36-spec-row'),cell=new El('dl','austa-v36-spec');cell.append(new El('dt','',label),new El('dd','',value));row.append(cell);grid.append(row);section.append(grid);root.append(section);return cell;}
test('business offers retain product specifications but remove company dossiers; ordinary offers stay unchanged',()=>{
 const f=setup(null),year=spec(f.main,'Buraxılış ili','2026'),tax=spec(f.main,'VÖEN','1234567890'),company=spec(f.main,'Şirkətin adı','Example');
 f.productOnlySpecs(f.page,{seller_profile_id:'seller',category:'cars'},f.c);
 assert.ok(year.parent);assert.equal(tax.parent,null);assert.equal(company.parent,null);
 const g=setup(null),personal=spec(g.main,'Ünvan','Bakı');g.productOnlySpecs(g.page,{category:'cars'},g.c);assert.ok(personal.parent);
});
test('legacy salon rows show actual product title and never fabricate product identity',()=>{
 const f=setup(null);spec(f.main,'Markalar','Company catalogue');
 f.productOnlySpecs(f.page,{details:{brand:'BMW',model:'X5',year:2026,mileage:0}}, {...f.c,source:'auto_dealer'});
 assert.equal(f.title.textContent,'BMW X5');assert.ok(f.main.querySelectorAll('dd').some(n=>n.textContent==='0'));
 const g=setup(null);g.productOnlySpecs(g.page,{dealer_name:'Company'},{...g.c,source:'auto_dealer'});assert.equal(g.title.textContent,'Avtomobil satış təklifi');
});
test('verified dealer identity precedes contact; company details follow contact; related cards are same seller only',async()=>{
 const row=(id,seller_profile_id,status='active')=>({id,source:'vehicle',category:'cars',status,payload:{seller_profile_id}});
 const f=setup({id:'seller',display_name:'A-USTA dealer',business_type:'dealer',sector:'dealer',description:'Company introduction'},[row('current','seller'),row('other','seller'),row('foreign','different'),row('expired','seller','expired')]);
 await f.installBusinessPanel(f.page,{id:'current',seller_profile_id:'seller'},f.c);
 const head=f.side.querySelector('.austa-v438-company-head'),company=f.side.querySelector('.austa-v438-company');
 assert.ok(f.side.children.indexOf(head)<f.side.children.indexOf(f.message));assert.ok(f.side.children.indexOf(company)>f.side.children.indexOf(f.message));
 assert.equal(f.main.querySelector('h3').textContent,'Salonun digər elanları');assert.deepEqual(f.rendered,['other']);assert.deepEqual(f.filters,[['payload->>seller_profile_id','seller'],['status','active']]);
 company.querySelector('button').click();assert.deepEqual(f.opened,[['seller','all']]);
});
test('no public profile never inserts verified company panel; failed feed remains explicit',async()=>{
 const f=setup(null);await f.installBusinessPanel(f.page,{id:'current',seller_profile_id:'seller'},f.c);assert.equal(f.side.querySelector('.austa-v438-company'),null);
 const g=setup({id:'seller',display_name:'Company',business_type:'service'},[],new Error('unavailable'));await g.installBusinessPanel(g.page,{id:'current',seller_profile_id:'seller'},g.c);
 assert.match(g.main.querySelector('.austa-v438-company-other').querySelector('p').textContent,/yüklənmədi/);
});
test('mobile contract separates product facts and verified seller listings',()=>{
 assert.match(mobile,/companyDetailKeys=new Set\(\['company_name','legal_name','tax_id'/);
 assert.match(mobile,/row\.status==='active'&&row\.seller_profile_id===found\.seller_profile_id/);
 assert.match(mobile,/Salonun digər elanları/);assert.match(mobile,/!isBusinessProfile&&<><Section title="Oxşar elanlar"/);
});

test('V4.50 rental booking follows message, and company link and related offers stay rental-only',async()=>{
 const row=(id,category,seller_profile_id='seller')=>({id,source:'vehicle',category,status:'active',payload:{seller_profile_id}});
 const f=setup({id:'seller',display_name:'A-USTA rental',business_type:'dealer',sector:'rent',working_hours:'09:00–18:00',address:'Bakı, Xətai'},[row('current','rent'),row('next','rent'),row('sale','cars'),row('foreign','rent','other')]);
 const item={id:'current',seller_profile_id:'seller',owner_id:'owner',listing_type:'rent',status:'active'};
 await f.installRentalBooking(f.page,item,f.c,{isOwner:false});
 const booking=f.side.querySelector('[data-rental-booking]');
 assert.ok(booking);assert.equal(f.side.children[f.side.children.indexOf(f.message)+1],booking);
 await f.installBusinessPanel(f.page,item,f.c);
 const company=f.side.querySelector('.austa-v438-company');
 assert.equal(f.side.children[f.side.children.indexOf(booking)+1],company);
 assert.equal(company.children[0].textContent,'Şirkətə keç');
 assert.equal(company.querySelector('.austa-v438-company-head').querySelector('strong').textContent,'A-USTA rental');
 assert.ok(company.querySelectorAll('p').some(el=>el.textContent==='İş saatları: 09:00–18:00'));
 assert.ok(company.querySelectorAll('p').some(el=>el.textContent==='Ünvan: Bakı, Xətai'));
 assert.deepEqual(f.filters,[['payload->>seller_profile_id','seller'],['status','active'],['category','rent']]);
 assert.deepEqual(f.rendered,['next']);company.querySelector('button').click();assert.deepEqual(f.opened,[['seller','rent']]);
});

test('zero and invalid deposits are omitted from personal and business rental details; positive amounts remain',()=>{
 for(const seller_profile_id of [undefined,'seller'])for(const deposit of [0,'0','0.00',null,undefined,-5,'invalid',300]){
  const f=setup(null),cell=spec(f.main,'Depozit',String(deposit)+' AZN'),year=spec(f.main,'Buraxılış ili','2026');
  f.productOnlySpecs(f.page,{listing_type:'rent',seller_profile_id,deposit},f.c);
  assert.equal(Boolean(cell.parent),deposit===300);
  assert.ok(year.parent);
 }
});
test('mobile rental link follows booking, uses exact verified seller and filters zero deposit',()=>{
 assert.match(mobile,/Sifariş et<\/Text><\/Pressable>}\{item\._category==='rent'&&isBusinessProfile&&sellerProfile&&<Pressable[^>]*accessibilityLabel="Şirkətə keç"/);
 assert.match(mobile,/sellerProfile\.id===item\.seller_profile_id/);
 assert.match(mobile,/key==='deposit'\)return Number\.isFinite\(Number\(value\)\)&&Number\(value\)>0/);
 assert.match(mobile,/setAvatarUrl\(''\);setBannerUrl\(''\);setItems\(\[\]\)/);
 assert.match(mobile,/queueMicrotask\(\(\)=>\{if\(active\)void load\(\);\}\);\s*return\(\)=>\{active=false;sequenceRef\.current\+\+;\};/);
});
