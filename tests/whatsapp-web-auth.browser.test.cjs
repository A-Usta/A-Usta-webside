// Synthetic UI/provider responses only; this suite never sends a real OTP.
const {test}=require('node:test'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {chromium}=require('playwright');
for(const width of [1536,390])test(`WhatsApp login and signup keep email/Google available at ${width}px`,async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});try{
  const p=await browser.newPage({viewport:{width,height:900}});await p.route('https://test.supabase.co/functions/v1/whatsapp-send-sms',r=>r.fulfill({contentType:'application/json',body:'{"enabled":true}',headers:{'access-control-allow-origin':'*'}}));
  await p.setContent('<main id="austaAccountModal"><button data-action="login">Hesab</button></main>');
  await p.evaluate(()=>{window.calls=[];window.AUSTA_SUPABASE={supabaseUrl:'https://test.supabase.co',auth:{getSession:async()=>({data:{session:null}}),signInWithOtp:async x=>{window.calls.push(x);return {error:null};},verifyOtp:async()=>({error:{message:'synthetic invalid code'}})}};});
  await p.addStyleTag({content:fs.readFileSync(path.resolve(__dirname,'../assets/account/personal-account.css'),'utf8')});
  await p.addScriptTag({path:path.resolve(__dirname,'../assets/account/web-auth.js')});await p.locator('[data-action=login]').click();await p.locator('[data-whatsapp-toggle]').waitFor({state:'visible'});
  assert.equal(await p.locator('[name=email]').isVisible(),true);await p.locator('[data-whatsapp-toggle]').click();assert.equal(await p.locator('[name=email]').isVisible(),false);await p.locator('[name=wa_phone]').fill('0501234567');await p.locator('[data-wa-send]').click();await p.locator('[data-wa-verify]').waitFor({state:'visible'});
  assert.equal(await p.evaluate(()=>calls[0].options.shouldCreateUser),false);await p.locator('[name=wa_code]').fill('123456');await p.locator('[data-wa-verify]').click();await p.waitForFunction(()=>document.querySelector('[data-feedback]').textContent.includes('Təsdiq tamamlanmadı'));
  await p.locator('[data-whatsapp-toggle]').click();assert.equal(await p.locator('[name=email]').isVisible(),true);assert.equal(await p.locator('[data-google-auth]').isVisible(),true);
  await p.locator('[data-mode=signup]').click();await p.locator('[data-whatsapp-toggle]').click();assert.equal(await p.locator('[name=wa_name]').isVisible(),true);assert.equal(await p.locator('[name=wa_legal]').isVisible(),true);assert.equal(await p.locator('[data-wa-verify]').isVisible(),false);
  await p.locator('.pa-auth-close').click();await p.locator('[data-action=login]').click();assert.equal(await p.locator('[name=wa_code]').inputValue(),'');
 }finally{await browser.close();}
});
test('Disabled readiness leaves WhatsApp unavailable and email login intact',async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});try{const p=await browser.newPage();await p.setContent('<main id="austaAccountModal"><button data-action="login">Hesab</button></main>');await p.evaluate(()=>{window.AUSTA_SUPABASE={supabaseUrl:'https://test.supabase.co',auth:{}};window.fetch=async()=>({ok:true,json:async()=>({enabled:false})});});await p.addScriptTag({path:path.resolve(__dirname,'../assets/account/web-auth.js')});await p.locator('[data-action=login]').click();assert.equal(await p.locator('[data-whatsapp-toggle]').isVisible(),false);assert.equal(await p.locator('[name=email]').isVisible(),true);assert.equal(await p.locator('[data-google-auth]').isVisible(),true);}finally{await browser.close();}
});
