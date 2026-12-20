'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const http=require('node:http');
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const router=read('assets/marketplace/listing-detail.js');
const v36=read('assets/marketplace/listing-detail-v36.js');
const css=read('assets/marketplace/listing-detail-v36.css');
const start=v36.indexOf('/* V4.26 integration start */');
const end=v36.indexOf('/* V4.26 integration end */',start);
const presentation=v36.slice(start,end+'/* V4.26 integration end */'.length);
function fixture(){
 return '<!doctype html><html lang="az"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}#austaFinalListingPage{position:fixed;inset:0;overflow:auto}.austa-final-page{min-height:100vh}.austa-final-top{position:sticky;top:0}.austa-final-wrap{display:grid;grid-template-columns:minmax(0,1fr) 300px}.austa-final-side-sticky{position:sticky;top:100px}</style></head><body><main id="homepage-shell">A-USTA homepage</main><div id="austaV351TopAd">TOP TEST AD</div><header id="austaMainHeader">A-USTA main header</header><script>const listing={id:"v426-router-fixture",owner_id:"fixture-owner",status:"active",payload:{listing_type:"sale",brand:"Mercedes-Benz",model:"B 200",year:2006,price:10300,region:"Bakı",description:"Fixture description"}};window.AUSTA_SUPABASE={auth:{getSession:async()=>({data:{session:null},error:null}),getUser:async()=>({data:{user:null},error:null}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})},from:()=>({select(){return this},eq(){return this},maybeSingle:async()=>({data:listing,error:null})})};</script></body></html>';
}
test('router mounts a standalone document only with austa_detail=1 and retains the modal route',async()=>{
 const server=http.createServer((_req,res)=>res.writeHead(200,{'content-type':'text/html; charset=utf-8'}).end(fixture()));
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.AUSTA_CHROMIUM_EXECUTABLE_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
  for(const standalone of [false,true]){
   const page=await browser.newPage({viewport:{width:1366,height:900}});
   const query='?listing=v426-router-fixture&source=vehicle'+(standalone?'&austa_detail=1':'');
   await page.goto('http://127.0.0.1:'+server.address().port+query,{waitUntil:'domcontentloaded'});
   await page.addStyleTag({content:css});
   await page.addScriptTag({content:router});
   await page.evaluate(()=>{
    window.AUSTA_LISTING_DETAIL.install({
     hydrate:async item=>item,
     render:async(_item,context)=>{
      const root=document.createElement('div');
      root.id='austaFinalListingPage';
      root.innerHTML='<div class="austa-final-page"><header class="austa-final-top"><button class="austa-final-back">Geri</button></header><div class="austa-final-wrap"><main class="austa-final-main"><h1 class="austa-final-title">Mercedes-Benz B 200</h1></main><aside class="austa-final-sidebar"><div class="austa-final-side-sticky"><section class="austa-final-side-card"><div class="austa-final-price">10 300 AZN</div><button data-austa-phone>Nömrəni göstər</button></section></div></aside></div></div>';
      context.mount(root);
     }
    });
   });
   await page.addScriptTag({content:presentation});
   await page.waitForSelector('#austaFinalListingPage');
   if(standalone){
    await page.waitForFunction(()=>document.body.classList.contains('austa-v426-document'));
    assert.equal(await page.locator('#austaFinalListingPage').evaluate(n=>n.classList.contains('austa-v426-fullpage')),true);
    assert.equal(await page.locator('#austaFinalListingPage').getAttribute('aria-modal'),null);
    assert.equal(await page.locator('#austaFinalListingPage').getAttribute('role'),null);
    assert.equal(await page.locator('#homepage-shell').evaluate(n=>getComputedStyle(n).display),'none');
    await page.waitForFunction(()=>{
     const header=document.querySelector('#austaMainHeader'),ad=document.querySelector('#austaV351TopAd'),wrap=document.querySelector('.austa-final-wrap');
     return header?.parentElement?.classList.contains('austa-final-top')&&ad?.parentElement?.classList.contains('austa-final-page')&&wrap&&Boolean(ad.compareDocumentPosition(header)&Node.DOCUMENT_POSITION_FOLLOWING)&&Boolean(header.compareDocumentPosition(wrap)&Node.DOCUMENT_POSITION_FOLLOWING);
    });
   }else{
    assert.equal(await page.locator('#austaFinalListingPage').evaluate(n=>n.classList.contains('austa-v426-fullpage')),false);
    assert.equal(await page.locator('#austaFinalListingPage').getAttribute('role'),'dialog');
    assert.equal(await page.locator('#austaFinalListingPage').getAttribute('aria-modal'),'true');
    assert.equal(await page.locator('#homepage-shell').evaluate(n=>getComputedStyle(n).display),'block');
   }
   await page.close();
  }
 }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
});
