const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');

const root=path.resolve(__dirname,'..');

test('web signup requires Gmail before contacting Supabase and offers Google OAuth',async()=>{
  const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  try{
    const page=await browser.newPage();
    await page.setContent('<main id="austaAccountModal"><button data-action="login">Hesab</button></main>');
    await page.evaluate(()=>{
      window.__authCalls=[];
      window.AUSTA_SUPABASE={auth:{
        signUp:async payload=>{window.__authCalls.push(['signup',payload.email]);return {data:{user:null,session:null},error:null};},
        signInWithOAuth:async payload=>{window.__authCalls.push(['oauth',payload.provider]);return {data:{url:'https://oauth.test/authorize'},error:null};},
      }};
    });
    await page.addScriptTag({path:path.join(root,'assets/account/web-auth.js')});
    await page.locator('[data-action=login]').click();
    await page.locator('[data-mode=signup]').click();
    const email=page.locator('[name=email]');
    await email.fill('person@example.com');
    await page.locator('.pa-auth-submit').click();
    assert.equal(await page.evaluate(()=>window.__authCalls.length),0);
    assert.match(await page.locator('[data-error=email]').innerText(),/@gmail\.com/);
    await email.fill('  Owner.Name@GMAIL.com  ');
    await page.locator('[name=password]').fill('local-test-password');
    await page.locator('.pa-auth-submit').click();
    await page.waitForFunction(()=>window.__authCalls.length===1);
    assert.deepEqual(await page.evaluate(()=>window.__authCalls[0]),['signup','owner.name@gmail.com']);
    assert.equal(await page.locator('[data-google-auth]').isVisible(),true);
  }finally{await browser.close();}
});
