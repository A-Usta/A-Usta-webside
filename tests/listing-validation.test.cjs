const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),Module=require('node:module'),cp=require('node:child_process');
const root=path.resolve(__dirname,'..');
function loadFixture(file,marker,suffix,transform=s=>s){
 const filename=path.join(__dirname,file),m=new Module(filename,module);m.filename=filename;m.paths=module.paths;
 const code=transform(fs.readFileSync(filename,'utf8').split(marker)[0]);
 m._compile(code+'\nmodule.exports='+suffix+';',filename);return m.exports;
}
const publishFixture=loadFixture('listing-publish.test.cjs','const noSuccess=f=>','fixture',s=>s.replace('return {state,files,window,api,core,create,failure','return {context,state,files,window,api,core,create,failure'));
const formFixture=loadFixture('rent-rental-type.test.cjs','for(const value of values){','fixture');
const detailFixture=loadFixture('listing-details.test.cjs','for(const [type,keys] of Object.entries(fields)){','fixture');
const tableFor=type=>['cars','rent'].includes(type)?'vehicle_listings':['service','usta'].includes(type)?'service_provider_listings':'marketplace_listings';
const valid={brand:'Land Rover',model:'Range Rover Sport',year:2026,price:100,daily_price:50,phone:'123',name:'Name',title:'Title',specialty:'Engine'};
const managed=['owner_id','status','promotion_type','promotion_started_at','promotion_until','last_boosted_at','seller_profile_id','rating','reviews_count','has_video','created_at','updated_at','published_at'];
function setup(type='cars'){
 const f=publishFixture();
 for(const file of ['assets/vehicle/technical.js','assets/vehicle/vin.js','assets/marketplace/card-data.js'])vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),f.context);
 f.files.images=[{name:'photo.jpg',type:'image/jpeg',size:128}];f.files.videos=type==='plate'?[]:[{name:'clip.mp4',type:'video/mp4',size:256}];
 const stored={id:'existing',owner_id:'owner-1',status:'active',listing_type:type==='rent'?'rent':'sale',...valid,mileage:123,deposit:150,rental_type:type==='rent'?'Aylıq':null,vin:'1HGCM82633A004352',rating:4.8,reviews_count:57,has_video:false,details:{legacy:{keep:[1,2]}}};
 return Object.assign(f,{stored,async createValid(patch={}){return f.create(type,{...valid,...patch});},async edit(patch={}){if(!f.state.tables[tableFor(type)].length)f.state.tables[tableFor(type)].push({...stored});return f.api.updateListing(type,'existing',patch);}});
}
const assertNoWrite