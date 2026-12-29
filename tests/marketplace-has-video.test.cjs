const assert = require('node:assert/strict');
const {test} = require('node:test');
const vm = require('node:vm');
const fs = require('node:fs');
const cp = require('node:child_process');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const script = (id, text=html) => {
  const match = text.match(new RegExp('<script id="'+id+'">([\\s\\S]*?)</script>'));
  assert.ok(match, id); return match[1];
};
const routerId = 'austa-v153b-all-real-listing-router';
const mediaId = 'austa-v153d-14-category-media-js';
const categories = ['parts','accessories','moto','special','bus','water','caravan','trailer','plate'];

function fixture({flag=false, videos=0, images=0, fail, failUploadAt=0, failRelationAt=0, failFlagUpdate=false, foreignOwner=false}={}) {
  const state = {listing:{id:'listing-1',owner_id:foreignOwner?'other':'owner-1',has_video:flag}, media:[],calls:[],writes:[],uploads:0,relationInserts:0,mediaBuilds:0,failFlagUpdate};
  for(let i=0;i<videos;i++) state.media.push({id:'video-'+i,listing_id:'listing-1',owner_id:'owner-1',media_type:'video',sort_order:i,is_cover:false});
  for(let i=0;i<images;i++) state.media.push({id:'image-'+i,listing_id:'listing-1',owner_id:'owner-1',media_type:'image',sort_order:i,is_cover:i===0});
  const files = {images:[], videos:[]};
  class Query {
    constructor(table){this.table=table;this.filters=[];this.op='read';}
    order(){return this;}range(start,end){this.rangeN=[start,end];return this;}
    select(projection){this.projection=projection;return this;}
    eq(column,value){this.filters.push([column,value]);return this;}
    limit(){return this;}
    insert(row){this.op='insert';this.row=row;return this;}
    update(row){this.op='update';this.row=row;return this;}
    single(){return this;}
    then(resolve,reject){return Promise.resolve().then(()=>this.exec()).then(resolve,reject);}
    exec(){
      state.calls.push({table:this.table,op:this.op,filters:this.filters,row:this.row});
      const error = label => ({data:null,error:new Error(label)});
      if(this.table==='marketplace_listing_media'){
        if(this.op==='insert'){
          state.relationInserts++;
          if(failRelationAt===state.relationInserts)return error('relation insert failed');
          state.media.push({id:'new-'+state.relationInserts,...this.row});return {data:null,error:null};
        }
        assert.equal(this.op,'read');
        assert.ok(this.filters.some(([c,v])=>c==='listing_id'&&v===state.listing.id));
        const videoOnly=this.filters.some(([c,v])=>c==='media_type'&&v==='video');
        if(!videoOnly){const rows=state.media.filter(r=>this.filters.every(([c,v])=>r[c]===v));return {data:this.rangeN?rows.slice(this.rangeN[0],this.rangeN[1]+1):rows,error:null};}
        if(fail==='read')return error('media query failed');
        if(fail==='format')return {data:null,error:null};
        return {data:state.media.filter(r=>this.filters.every(([c,v])=>r[c]===v)).slice(0,1),error:null};
      }
      assert.equal(this.table,'marketplace_listings');
      if(this.op==='insert'){
        state.writes.push(this.row);state.listing={...this.row,id:this.row.id||'listing-1'};
        return {data:{...state.listing},error:null};
      }
      if(this.op==='read')return {data:this.filters.every(([c,v])=>state.listing[c]===v)?{...state.listing}:null,error:null};
      assert.equal(this.op,'update');
      assert.ok(this.filters.some(([c,v])=>c==='owner_id'&&v==='owner-1'));
      assert.ok(this.filters.some(([c,v])=>c==='id'&&v===state.listing.id));
      if(fail==='update'||(state.failFlagUpdate&&Object.keys(this.row).length===1))return error('listing update failed');
      if(!this.filters.every(([c,v])=>state.listing[c]===v))return error('owner denied');
      state.writes.push(this.row);Object.assign(state.listing,this.row);
      return {data:{...state.listing},error:null};
    }
  }
  const sb = {
    auth:{getSession:async()=>({data:{session:{user:{id:'owner-1',email:'owner@example.com',email_confirmed_at:'2026-01-01'}}},error:null}),getUser:async()=>({data:{user:{id:'owner-1',email:'owner@example.com',email_confirmed_at:'2026-01-01'}},error:null})},
    from:table=>new Query(table),
    rpc:async(name,args)=>{if(name==='austa_submit_listing_review'){
   assert.equal(args.p_source,'marketplace_listings');assert.equal(args.p_listing_id,state.listing.id);assert.equal(args.p_email,'owner@example.com');assert.equal(state.listing.owner_id,'owner-1');assert.ok(['draft','inactive'].includes(state.listing.status));
   state.listing.status='pending';return {data:{id:state.listing.id,status:'pending'},error:null};
  }throw Error('Unexpected RPC: '+name);},
    storage:{from(bucket){assert.equal(bucket,'marketplace-media');return {
      async upload(){state.uploads++;return {error:state.uploads===failUploadAt?new Error('upload failed'):null};},
      async remove(){return {error:null};}
    };}}
  };
  const document = {readyState:'loading',addEventListener(){},getElementById(id){
    if(id==='austaV153DImages')return {files:files.images};
    if(id==='austaV153DVideo')return {files:files.videos};
    return null;
  }};
  const window = {AUSTA_SUPABASE:sb,dispatchEvent(){},crypto:{randomUUID:()=> 'random'},
    AUSTA_V153C:{open(){},async edit(){return 'edited';}}};
  const context = vm.createContext({window,document,console:{log(){},warn(){},error(){}},
    CustomEvent:class{},setTimeout(){},clearTimeout(){},alert(){}});
  vm.runInContext(fs.readFileSync(path.join(root,'assets/marketplace/listing-publish.js'),'utf8'),context);
  vm.runInContext(script(routerId),context);
  const mediaSource=script(mediaId);
  const tail=mediaSource.lastIndexOf('})();');assert.ok(tail>0);
  vm.runInContext(mediaSource.slice(0,tail)+`
    window.__mediaTest={uploadMedia,patchSave,patchOpen};
    buildMediaBox=()=>{window.__mediaBuilds=(window.__mediaBuilds||0)+1;};
  `+mediaSource.slice(tail),context);
  window.__mediaTest.patchSave();
  const api=window.AUSTA_V153;
  const metadata=(type='parts',extra={})=>api.updateListing(type,'listing-1',{title:'Updated',price:25,description:'Text',...extra});
  return {state,files,window,api,metadata,media:window.__mediaTest};
}
const video = name => ({name,type:'video/mp4',size:256});
const image = name => ({name,type:'image/jpeg',size:128});

for(const type of categories){
  test(`${type}: create ignores optimistic form flag, starts false`,async()=>{
    const f=fixture();await f.api.saveListing(type,{review_email:'owner@example.com',title:'Listing',price:10,has_video:true,hasVideo:true});
    assert.equal(f.state.listing.has_video,false);
  });
  for(const hasVideo of [true,false]){
    test(`${type}: metadata edit preserves ${hasVideo} from actual media`,async()=>{
      const f=fixture({flag:hasVideo,videos:hasVideo?1:0});await f.metadata(type);
      assert.equal(f.state.listing.has_video,hasVideo);
    });
  }
}

test('explicit false/stale form input cannot clear real video',async()=>{
  const f=fixture({flag:true,videos:1});await f.metadata('parts',{has_video:false,hasVideo:false});
  assert.equal(f.state.listing.has_video,true);
});
test('explicit true input cannot fabricate video',async()=>{
  const f=fixture();await f.metadata('parts',{has_video:true});assert.equal(f.state.listing.has_video,false);
});
test('image-only media derives false',async()=>{
  const f=fixture({images:2,flag:true});await f.metadata();assert.equal(f.state.listing.has_video,false);
});
test('first video upload confirms relation then synchronizes true',async()=>{
  const f=fixture();f.files.videos=[video('clip.mp4')];await f.media.uploadMedia('parts','listing-1');
  assert.equal(f.state.listing.has_video,true);
  assert.equal(f.state.media.filter(r=>r.media_type==='video').length,1);
  const ops=f.state.calls.map(r=>r.table+':'+r.op);
  assert.deepEqual(ops,['marketplace_listings:read','marketplace_listing_media:read','marketplace_listings:read','marketplace_listing_media:insert','marketplace_listing_media:read','marketplace_listings:update']);
});
test('create wrapper with successful video produces real true',async()=>{
  const f=fixture();f.media.patchSave();f.files.videos=[video('clip.mp4')];
  await f.api.saveListing('parts',{review_email:'owner@example.com',title:'Listing',price:10});
  assert.equal(f.state.writes[0].has_video,false);assert.equal(f.state.listing.has_video,true);
});
test('edit wrapper adds first video after metadata update',async()=>{
  const f=fixture();f.media.patchSave();f.files.videos=[video('clip.mp4')];await f.metadata();
  assert.equal(f.state.listing.has_video,true);
});
test('image edit with existing video stays true',async()=>{
  const f=fixture({flag:true,videos:1});f.media.patchSave();f.files.images=[image('image.jpg')];await f.metadata();
  assert.equal(f.state.listing.has_video,true);
});
test('confirmed removal of only video reconciles false',async()=>{
  const f=fixture({flag:true,videos:1});f.state.media=[];
  await f.api.syncMarketplaceHasVideo('listing-1');assert.equal(f.state.listing.has_video,false);
});
test('removal of one of multiple videos retains true',async()=>{
  const f=fixture({flag:true,videos:2});f.state.media.pop();
  await f.api.syncMarketplaceHasVideo('listing-1');assert.equal(f.state.listing.has_video,true);
});
test('failed removal leaves relation present: reconciliation preserves true',async()=>{
  const f=fixture({flag:true,videos:1});await f.api.syncMarketplaceHasVideo('listing-1');
  assert.equal(f.state.listing.has_video,true);assert.equal(f.state.media.length,1);
});
for(const fail of ['read','format']){
  test(`${fail} media state: metadata update fails without false write`,async()=>{
    const f=fixture({flag:true,videos:1,fail});await assert.rejects(f.metadata());
    assert.equal(f.state.listing.has_video,true);assert.equal(f.state.writes.length,0);
  });
}
for(const opts of [{failUploadAt:1},{failRelationAt:1}]){
  test(`${JSON.stringify(opts)}: no false-positive flag`,async()=>{
    const f=fixture(opts);f.files.videos=[video('clip.mp4')];
    await assert.rejects(f.media.uploadMedia('parts','listing-1'));
    assert.equal(f.state.listing.has_video,false);assert.equal(f.state.media.length,0);
  });
}
test('later upload failure retains true for first confirmed video',async()=>{
  const f=fixture({failUploadAt:2});f.files.videos=[video('a.mp4'),video('b.mp4')];
  await assert.rejects(f.media.uploadMedia('parts','listing-1'));
  assert.equal(f.state.media.length,1);assert.equal(f.state.listing.has_video,true);
});
test('later relation failure retains true for first confirmed video',async()=>{
  const f=fixture({failRelationAt:2});f.files.videos=[video('a.mp4'),video('b.mp4')];
  await assert.rejects(f.media.uploadMedia('parts','listing-1'));
  assert.equal(f.state.media.length,1);assert.equal(f.state.listing.has_video,true);
});
test('listing sync failure surfaces; retry repairs persisted relation',async()=>{
  const f=fixture({failFlagUpdate:true});f.files.videos=[video('a.mp4')];
  await assert.rejects(f.media.uploadMedia('parts','listing-1'));
  assert.equal(f.state.media.length,1);assert.equal(f.state.listing.has_video,false);
  f.state.failFlagUpdate=false;
  await f.api.syncMarketplaceHasVideo('listing-1');
  assert.equal(f.state.listing.has_video,true);assert.equal(f.state.uploads,1);
});
test('metadata update failure preserves old flag and prevents upload',async()=>{
  const f=fixture({flag:true,videos:1,fail:'update'});f.media.patchSave();f.files.videos=[video('a.mp4')];
  await assert.rejects(f.metadata());assert.equal(f.state.listing.has_video,true);assert.equal(f.state.uploads,0);
});
test('owner-scoped synchronization rejects another owner',async()=>{
  const f=fixture({foreignOwner:true,videos:1});await assert.rejects(f.api.syncMarketplaceHasVideo('listing-1'));
  assert.equal(f.state.writes.length,0);
});
test('edit mounts shared media inputs for Marketplace, Provider and Dealer',async()=>{
  const f=fixture();f.media.patchOpen();
  await f.window.AUSTA_V153C.edit({id:'listing-1',category:'parts',__austa_table:'marketplace_listings'});assert.equal(f.window.__mediaBuilds,1);
  await f.window.AUSTA_V153C.edit({id:'listing-1',provider_type:'service',__austa_table:'service_provider_listings'});assert.equal(f.window.__mediaBuilds,2);
  await f.window.AUSTA_V153C.edit({id:'listing-1',__austa_table:'auto_dealer_listings'});assert.equal(f.window.__mediaBuilds,3);
});
test('missing listing ID cannot query/write',async()=>{
  const f=fixture();await assert.rejects(f.api.syncMarketplaceHasVideo(''));assert.equal(f.state.calls.length,0);
});
test('no files means no upload or sync work',async()=>{
  const f=fixture({flag:true,videos:1});await f.media.uploadMedia('parts','listing-1');
  assert.equal(f.state.calls.length,0);assert.equal(f.state.listing.has_video,true);
});
test('unrelated inline scripts and five pre-existing syntax issues remain unchanged',()=>{
  const base=cp.execFileSync('git',['show','b79d65485cad6ad27b5bbfb62536e0d728907936:index.html'],{cwd:root,encoding:'utf8',maxBuffer:1e7});
  const scripts=text=>[...text.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
  const baseline=require('./helpers/seller-integration-baseline.cjs'),legacyExcluded=new Set([' src="assets/marketplace/seller-intent.js"',' src="assets/marketplace/listing-preview.js"',' src="assets/marketplace/listing-lifecycle.js"',' src="assets/marketplace/media-manager.js"']),old=scripts(baseline.withoutSellerPresentation(base)).filter(([,attrs])=>!legacyExcluded.has(attrs));let normalizedCurrent=baseline.withoutSellerPresentation(baseline.withBaselineOwnerDelete(require('./helpers/homepage-baseline.cjs').normalizeV4251IndexDelta(require('./helpers/homepage-baseline.cjs').normalizeV4252IndexDelta(require('./helpers/v4224-service-flow-baseline.cjs').normalizeCurrentServiceUi(require('./helpers/homepage-baseline.cjs').normalizeV4252IndexDelta(html),{keepProtectedForms:true}))),base));const routed="window.open(url.href,'_blank','noopener');";const videoViewer=scripts(html).find(([attrs])=>/id=["']austa-v159-real-home-videos["']/.test(attrs));assert.ok(videoViewer,'V4.6 video viewer script exists');assert.equal(videoViewer[2].split(routed).length,2,'exact V4.55 standalone video-to-detail router');const current=scripts(normalizedCurrent);assert.equal(old.length,current.length);let legacy=0;
  for(let i=0;i<old.length;i++){
    const id=current[i][1];let before,after;
    try{new vm.Script(old[i][2]);}catch(e){before=e.message;legacy++;}
    try{new vm.Script(current[i][2]);}catch(e){after=e.message;}
    assert.equal(after,before);
    if(!id.includes(routerId)&&!id.includes(mediaId)&&!id.includes('austa-v153c-real-listing-form-js')&&!id.includes('austa-final-full-listing-js')){
      const body=id.includes('austa-v151-marketplace-js')?require('./helpers/homepage-baseline.cjs').normalizeV4252HomeGrouping(current[i][2],old[i][2]):current[i][2];
      assert.equal(body,old[i][2]);
    }
  }
  assert.equal(legacy,5);
});

test('V4.6 video viewer keeps source-aware detail, persisted mute, loop, autoplay and background pause',()=>{const body=script('austa-v159-real-home-videos');assert.match(body,/url\.searchParams\.set\('source',card\.dataset\.v48Source==='auto_dealer'\?'auto_dealer':'vehicle'\)/);assert.match(body,/new URL\(window\.AUSTA_LISTING_DETAIL\.url\(id,source\)\)/);assert.match(body,/url\.searchParams\.set\('austa_detail','1'\)/);assert.match(body,/window\.open\(url.href,'_blank','noopener'\)/);assert.match(body,/openRealListing\(id,item\?\.type==='dealer'\?'auto_dealer':'vehicle'\)/);assert.doesNotMatch(body,/AUSTA_LISTING_DETAIL\.open\(/);assert.match(body,/localStorage\.getItem\(\"austa:video:muted:v1\"\)/);assert.match(body,/video\.muted=viewerMuted;video\.loop=true/);assert.match(body,/localStorage\.setItem\('austa:video:muted:v1',String\(viewerMuted\)\)/);assert.match(body,/document\.addEventListener\('visibilitychange',pauseWhenHidden\)/);assert.match(body,/playActive\(activeIndex\)/);});

test('V4.55 video listing opens the canonical standalone detail in a new tab for both sources',()=>{
  const body=script('austa-v159-real-home-videos');
  const route=body.match(/  function openRealListing\(id,source='vehicle'\)\{[\s\S]*?\n  \}/);
  assert.ok(route,'bounded production video route');
  const calls=[],opened=[];
  const context=vm.createContext({URL,window:{AUSTA_LISTING_DETAIL:{url(id,source){calls.push([id,source]);const url=new URL('https://a-usta.az/');url.searchParams.set('listing',id);url.searchParams.set('source',source);return url.href;}},open(...args){opened.push(args);}}});
  vm.runInContext(route[0]+"\nopenRealListing('vehicle-id');openRealListing('dealer-id','auto_dealer');",context);
  assert.deepEqual(calls,[['vehicle-id','vehicle'],['dealer-id','auto_dealer']]);
  assert.equal(opened.length,2);
  for(const [i,[href,target,features]] of opened.entries()){
    const url=new URL(href);assert.equal(url.origin,'https://a-usta.az');
    assert.equal(url.searchParams.get('listing'),calls[i][0]);
    assert.equal(url.searchParams.get('source'),calls[i][1]);
    assert.equal(url.searchParams.get('austa_detail'),'1');
    assert.equal(target,'_blank');assert.equal(features,'noopener');
  }
});
