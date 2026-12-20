'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),ORDER='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const mime={'.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png'};
test('WEB live map shows real shared markers, revokes on close, and opens no GPS until consent',async()=>{
 const b=await chromium.launch(process.env.AUSTA_CHROMIUM_PATH?{executablePath:process.env.AUSTA_CHROMIUM_PATH,args:['--no-sandbox']}:{});
 const server=http.createServer((req,res)=>{
  if(req.url==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end('<!doctype html><html><head><link rel="stylesheet" href="/assets/service/live-tracking.css"></head><body><button data-austa-track-order="'+ORDER+'">Canlı sifariş xəritəsi</button><script src="/assets/service/live-tracking.js"></script></body></html>');}
  const file=path.resolve(root,'.'+req.url);if(!file.startsWith(root+'/assets/')||!fs.existsSync(file)){res.statusCode=404;return res.end();}
  res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.end(fs.readFileSync(file));
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));

 const positions={},calls=[];
 const create=async(role,coords)=>{
  const ctx=await b.newContext({geolocation:coords,permissions:['geolocation'],viewport:{width:390,height:790}});
  const p=await ctx.newPage();
  await p.exposeFunction('trackingRPC',async(name,args)=>{
   calls.push({role,name,args});
   if(name==='austa_set_my_service_order_stage')return {data:'en_route',error:null};
   assert.equal(name,'austa_service_tracking');assert.equal(args.p_order_id,ORDER);
   if(args.p_action==='share')positions[role]={latitude:args.p_latitude,longitude:args.p_longitude,accuracy:args.p_accuracy,fresh_for_ms:90000};
   if(args.p_action==='stop')delete positions[role];
   return {data:{role,status:'accepted',stage:'en_route',pickup:{latitude:40.4,longitude:49.8},customer:positions.customer||null,provider:positions.provider||null},error:null};
  });
  await p.addInitScript(()=>{
   window.AUSTA_SUPABASE={rpc:(name,args)=>window.trackingRPC(name,args),auth:{onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})}};
  });
  await p.goto('http://127.0.0.1:'+server.address().port);
  await p.getByRole('button',{name:'Canlı sifariş xəritəsi'}).click();
  await p.getByRole('button',{name:'Canlı məkanımı paylaş'}).waitFor();
  return p;
 };
 try{
  const customer=await create('customer',{latitude:40.41,longitude:49.81,accuracy:5});
  const provider=await create('provider',{latitude:40.42,longitude:49.82,accuracy:8});
  await provider.getByText('Təminatçı · məkan paylaşılmayıb',{exact:true}).waitFor();
  assert.equal(calls.filter(c=>c.args.p_action==='share').length,0);
  await provider.getByRole('button',{name:'Canlı məkanımı paylaş'}).click();
  await provider.getByText('Təminatçı · canlı məkan',{exact:true}).waitFor();
  await customer.getByRole('button',{name:'Canlı məkanımı paylaş'}).click();
  await customer.getByText('Müştəri · canlı məkan',{exact:true}).waitFor();
  await customer.getByText('Təminatçı · canlı məkan',{exact:true}).waitFor();
  await customer.locator('.leaflet-overlay-pane svg path').first().waitFor({state:'attached'});
  await customer.waitForFunction(()=>document.querySelectorAll('.leaflet-tooltip').length===2);
  assert.match(await customer.getByRole('link',{name:/Google Maps/}).getAttribute('href'),/40\.42%2C49\.82/);
  await customer.getByRole('button',{name:'Bağla'}).click();
  await customer.waitForFunction(()=>!document.querySelector('dialog'));
  for(let i=0;i<30&&positions.customer;i++)await new Promise(r=>setTimeout(r,30));
  assert.equal(positions.customer,undefined);
  await provider.getByRole('button',{name:'Məkan paylaşımını dayandır'}).click();
  await provider.getByText('Məkan paylaşımı dayandırıldı.',{exact:true}).waitFor();
  assert.equal(positions.provider,undefined);
 }finally{await b.close();await new Promise(resolve=>server.close(resolve));}
});
