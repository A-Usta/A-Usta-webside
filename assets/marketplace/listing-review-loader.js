/* V4.68: the moderation UI is not needed on public/catalogue/account routes.
   The original module retains all server-enforced authorization and revision checks. */
(function(){
'use strict';
const own=document.currentScript;
if(!own?.src)return;
const url=new URL('listing-review-admin.js?v=20270102-v476',own.src).href;
let pending=null,failedPage=null,observer;
function prepare(){
 const page=document.getElementById('austa-admin-kyc');
 if(!page||window.AUSTA_LISTING_REVIEW_ADMIN||pending||failedPage===page)return;
 const script=document.createElement('script');
 script.src=url;script.async=true;
 pending=script;
 script.onload=()=>{
  pending=null;
  if(window.AUSTA_LISTING_REVIEW_ADMIN){observer.disconnect();return;}
  failed();
 };
 function failed(){
  pending=null;script.remove();failedPage=page;
  if(!page.isConnected)return;
  const status=document.createElement('p');
  status.setAttribute('role','status');status.textContent='Elan yoxlama bölməsi yüklənmədi. ';
  const retry=document.createElement('button');retry.type='button';retry.textContent='Yenidən yoxla';
  retry.onclick=()=>{status.remove();failedPage=null;prepare();};
  status.append(retry);page.append(status);
 }
 script.onerror=failed;
 document.head.append(script);
}
function start(){
 if(window.AUSTA_LISTING_REVIEW_ADMIN)return;
 observer=new MutationObserver(prepare);
 observer.observe(document.body,{childList:true,subtree:true});
 prepare();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
