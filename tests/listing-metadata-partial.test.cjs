const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const cp=require('node:child_process');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const html=require('./helpers/e2b-baseline.cjs').normalize(require('./helpers/v4224-service-flow-baseline.cjs').normalizeReviewedServiceUi(fs.readFileSync(path.join(root,'index.html'),'utf8')));
const baseline=cp.execFileSync('git',['show','a755d25b7ea953bec268bdcc105382330bc91c7b:index.html'],{cwd:root,encoding:'utf8',maxBuffer:6000000});
function script(html,id){const m=html.match(new RegExp('<script id="'+id+'">([\\s\\S]*?)</script>'));assert.ok(m,id);return m[1];}
function fixture(source=html){
 const state={writes:[],row:{id:'listing',owner_id:'owner',title:'Old',rating:4.8,reviews_count:57,latitude:40.4,longitude:49.8,year:2022,condition:'used',currency:'USD',experience:'10 years',message_contact:'contact'}};
 const sb={auth:{getSession:async()=>({data:{session:{user:{id:'owner'}}}})},from(table){
  const q={op:'read',filters:[],select(){return this},eq(k,v){this.filters.push([k,v]);return this},limit(){return this},single(){return this},insert(row){this.op='insert';this.row=row;return this},update(row){this.op='update';this.row=row;return this},then(resolve,reject){return Promise.resolve().then(()=>{
   if(table==='marketplace_listing_media')return {data:[],error:null};
   if(this.op==='read'){
    assert.ok(this.filters.some(([k,v])=>k==='id'&&v==='listing'));
    assert.ok(this.filters.some(([k,v])=>k==='owner_id'&&v==='owner'));
    return {data:{details:state.row.details??{}},error:null};
   }
   const row=JSON.parse(JSON.stringify(this.row));state.writes.push({table,row,filters:this.filters,op:this.op});Object.assign(state.row,row);return {data:{...state.row},error:null};
  }).then(resolve,reject)}};return q;}};
 const window={AUSTA_SUPABASE:sb,dispatchEvent(){}};
 const document={readyState:'loading',addEventListener(){},getElementById(){return null}};
 const context=vm.createContext({window,document,console,CustomEvent:class{},setTimeout(){},clearTimeout(){}});
 for(const file of ['assets/vehicle/technical.js','assets/vehicle/vin.js'])vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),context);
 window.AUSTA_MARKETPLACE_CARD_DATA={salePayload:()=>({})};
 vm.runInContext(script(source,'austa-v153b-all-real-listing-router'),context);
 let form=script(source,'austa-v153c-real-listing-form-