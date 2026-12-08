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

test('Google OAuth returns to the exact TEST entry and opens account only after session verification',async()=>{
  const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  try{
    const page=await browser.newPage();
    await page.route('http://localhost:3000/**',route=>route.fulfill({contentType:'text/html',body:'<main id="austaAccountModal"><button data-action="login">Hesab</button></main><div id="austaV39Main"></div>'}));
    await page.route('https://oauth.test/authorize',route=>route.fulfill({status:302,headers:{location:'http://localhost:3000/?austa_env=test#access_token=synthetic-test-callback'}}));
    await page.addInitScript(()=>{
      const verified=location.hash.includes('synthetic-test-callback');
      window.AUSTA_SUPABASE={auth:{
        signInWithOAuth:async payload=>{
          sessionStorage.setItem('test:redirect',payload.options.redirectTo);
          return {data:{url:'https://oauth.test/authorize'},error:null};
        },
        getUser:async()=>({data:{user:verified?{id:'fixture-user'}:null},error:null}),
      }};
      window.AUSTA_PERSONAL_ACCOUNT={bindAuth(){window.__bound=true;}};
      window.AUSTA_ACCOUNT_PAGE_V415={open(){window.__opened=true;}};
    });
    await page.goto('http://localhost:3000/?austa_env=test&utm_source=chatgpt.com#account');
    await page.addScriptTag({path:path.join(root,'assets/account/web-auth.js')});
    await page.locator('[data-action=login]').click();
    await Promise.all([page.waitForURL('http://localhost:3000/?austa_env=test#access_token=synthetic-test-callback'),page.locator('[data-google-auth]').click()]);
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('test:redirect')),'http://localhost:3000/?austa_env=test');
    await page.addScriptTag({path:path.join(root,'assets/account/web-auth.js')});
    await page.waitForFunction(()=>window.__opened&&window.__bound);
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('austa:google-oauth-return:v1')),null);
    assert.match(await page.locator('[data-pa-operation-feedback]').innerText(),/uğurla/);
  }finally{await browser.close();}
});
