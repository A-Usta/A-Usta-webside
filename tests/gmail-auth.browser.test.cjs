const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {chromium}=require('playwright');

const root=path.resolve(__dirname,'..');
async function waitForAuthDialog(page,pageErrors=[]){
  const dialog=page.locator('#austaWebAuthDialog');
  try{await dialog.waitFor({state:'visible',timeout:5000});return dialog;}
  catch(error){
    const state=await page.evaluate(()=>{const d=document.querySelector('#austaWebAuthDialog');return{exists:!!d,open:!!d?.open,modal:!!d?.matches(':modal'),mode:d?.dataset.mode,tabsHidden:!!d?.querySelector('.pa-auth-tabs')?.hidden,accountPage:document.body.classList.contains('austa-account-page')}}).catch(()=>({unavailable:true}));
    throw new Error('Auth dialog did not open: '+JSON.stringify({state,pageErrors}),{cause:error});
  }
}

test('web signup accepts valid email domains, rejects malformed email and offers Google OAuth',async()=>{
  const browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  try{
    const page=await browser.newPage();
    const pageErrors=[];page.on('pageerror',error=>pageErrors.push(error.message));
    await page.setContent('<main id="austaAccountModal"><button data-action="login">Hesab</button></main>');
    await page.evaluate(()=>{
      window.__authCalls=[];
      window.AUSTA_SUPABASE={rpc:async()=>({data:true,error:null}),auth:{
        signUp:async payload=>{window.__authCalls.push(['signup',payload.email]);return {data:{user:null,session:null},error:null};},
        signInWithOAuth:async payload=>{window.__authCalls.push(['oauth',payload.provider]);return {data:{url:'https://oauth.test/authorize'},error:null};},
      }};
    });
    await page.addScriptTag({path:path.join(root,'assets/account/web-auth.js')});
    await page.locator('[data-action=login]').click();
    await waitForAuthDialog(page,pageErrors);
    await page.locator('[data-mode=signup]').click();
    const email=page.locator('[name=email]');
    await email.fill('person@@example.com');
    await page.locator('.pa-auth-submit').click();
    assert.equal(await page.evaluate(()=>window.__authCalls.length),0);
    assert.match(await page.locator('[data-error=email]').innerText(),/e-poçt/);
    await email.fill('  Owner.Name@EXAMPLE.com  ');
    await page.locator('[name=full_name]').fill('A-USTA Owner');
    await page.locator('[name=phone]').fill('+994501234567');
    await page.locator('[name=password]').fill('local-test-password');
    await page.locator('[name=password_confirm]').fill('local-test-password');
    await page.locator('[name=legal_consent]').check();
    await page.locator('.pa-auth-submit').click();
    await page.waitForFunction(()=>window.__authCalls.length===1);
    assert.deepEqual(await page.evaluate(()=>window.__authCalls[0]),['signup','owner.name@example.com']);
    assert.equal(await page.locator('[data-signup-fields]').isVisible(),false);
    assert.equal(await page.locator('[data-google-auth]').isVisible(),true);
  }finally{await browser.close();}
});

test('Google OAuth returns to the exact TEST entry and opens account only after session verification',async()=>{
  const server=http.createServer((req,res)=>{
    if(req.url==='/authorize'){
      res.writeHead(302,{Location:'/?austa_env=test#access_token=synthetic-test-callback'});
      res.end();
      return;
    }
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
    res.end('<main id="austaAccountModal"><button data-action="login">Hesab</button></main><div id="austaV39Main"></div>');
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  const origin='http://127.0.0.1:'+server.address().port;
  let browser;
  try{
    browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
    const page=await browser.newPage();
    const pageErrors=[];page.on('pageerror',error=>pageErrors.push(error.message));
    await page.addInitScript(providerUrl=>{
      const verified=location.hash.includes('synthetic-test-callback');
      window.AUSTA_SUPABASE={rpc:async()=>({data:true,error:null}),auth:{
        signInWithOAuth:async payload=>{
          sessionStorage.setItem('test:redirect',payload.options.redirectTo);
          return {data:{url:providerUrl},error:null};
        },
        getUser:async()=>({data:{user:verified?{id:'fixture-user'}:null},error:null}),
      }};
      window.AUSTA_PERSONAL_ACCOUNT={bindAuth(){window.__bound=true;}};
      window.AUSTA_ACCOUNT_PAGE_V415={open(){window.__opened=true;}};
    },origin+'/authorize');
    await page.goto(origin+'/?austa_env=test&utm_source=chatgpt.com#account');
    await page.addScriptTag({path:path.join(root,'assets/account/web-auth.js')});
    await page.locator('[data-action=login]').click();
    await waitForAuthDialog(page,pageErrors);
    await Promise.all([page.waitForURL(origin+'/?austa_env=test#access_token=synthetic-test-callback'),page.locator('[data-google-auth]').click()]);
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('test:redirect')),origin+'/?austa_env=test');
    await page.addScriptTag({path:path.join(root,'assets/account/web-auth.js')});
    await page.waitForFunction(()=>window.__opened&&window.__bound);
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('austa:google-oauth-return:v1')),null);
    assert.match(await page.locator('[data-pa-operation-feedback]').innerText(),/uğurla/);
  }finally{
    await browser?.close();
    await new Promise(resolve=>server.close(resolve));
  }
});
