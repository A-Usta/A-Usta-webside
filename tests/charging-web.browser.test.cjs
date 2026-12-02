const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const browserAvailable=fs.existsSync(chromium.executablePath());

test('web charging CTA renders company-wide monthly packages and an empty real directory without fabricated stations',{skip:!browserAvailable},async()=>{
  const browser=await chromium.launch({args:['--no-sandbox']});
  try{
    const page=await browser.newPage({viewport:{width:390,height:844}});
    await page.route('https://charging.test/**',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html><head></head><body><div id="serviceGrid"></div></body></html>'}));
    await page.goto('https://charging.test/');
    await page.evaluate(()=>{
      const plans=[
        {plan_code:'START',display_name:'START',monthly_price_minor:1990,min_stations:1,max_stations:3,trial_days:30,reservation_commission_bps:0,included_features:[],is_active:true},
        {plan_code:'BUSINESS',display_name:'BİZNES',monthly_price_minor:4990,min_stations:4,max_stations:10,trial_days:30,reservation_commission_bps:0,included_features:[],is_active:true},
        {plan_code:'NETWORK',display_name:'ŞƏBƏKƏ',monthly_price_minor:9990,min_stations:11,max_stations:null,trial_days:30,reservation_commission_bps:0,included_features:[],is_active:true},
      ];
      window.AUSTA_SUPABASE={
        from(table){let row={table,limit:300};const q={select(){return q},eq(){return q},order(){return q},limit(n){row.limit=n;return q},maybeSingle(){return q},then(resolve,reject){return Promise.resolve({data:table==='charging_subscription_plans'?plans:table==='charging_public_stations'?[]:null,error:null}).then(resolve,reject)}};return q;},
        auth:{getUser:async()=>({data:{user:null},error:null})},storage:{from(){return{getPublicUrl(path){return{data:{publicUrl:'https://storage.test/'+path}}}}}},rpc:async()=>({data:null,error:null})
      };
    });
    await page.addScriptTag({path:path.join(root,'assets/charging/charging.js')});
    await page.addStyleTag({path:path.join(root,'assets/charging/charging.css')});
    assert.equal(await page.locator('#serviceGrid [data-austa-charging-open]').count(),1);
    await page.locator('#serviceGrid [data-austa-charging-open]').click();
    await page.locator('#austa-charging-dialog[aria-hidden="false"]').waitFor();
    const text=await page.locator('#austa-charging-dialog').innerText();
    for(const expected of ['START','19,90 AZN / ay','1–3 məntəqə','BİZNES','49,90 AZN / ay','4–10 məntəqə','ŞƏBƏKƏ','99,90 AZN / ay','0% rezervasiya komissiyası','Hələ ictimai məntəqə yoxdur'])assert(text.includes(expected),`missing ${expected}`);
    assert.equal(await page.locator('#austa-charging-dialog .ac-station').count(),0);
  }finally{await browser.close();}
});
