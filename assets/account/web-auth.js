/* V4.7.3: accessible e-mail auth surface backed by the existing Supabase client. */
(function(){
 'use strict';
 const RED='#FF0000',GREEN='#176244';
 let dialog=null,mode='signin',busy=false;
 const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function feedback(message,type='info',host){
  const target=host||document.querySelector('#austaV39Main')||document.querySelector('#austaAccountModal .austa-v39-main');
  if(!target)return;
  let box=target.querySelector(':scope > [data-pa-operation-feedback]');
  if(!box){box=document.createElement('div');box.dataset.paOperationFeedback='';box.className='pa-operation-feedback';target.prepend(box);}
  box.dataset.kind=type;box.setAttribute('role',type==='error'?'alert':'status');box.setAttribute('aria-live',type==='error'?'assertive':'polite');box.textContent=message;
 }
 function showConfirm({title='Təsdiq edin',message,confirmLabel='Təsdiqlə',danger=false}={}){
  return new Promise(resolve=>{
   const d=document.createElement('dialog');d.className='pa-confirm-dialog';d.setAttribute('aria-labelledby','pa-confirm-title');
   d.innerHTML='<section><h2 id="pa-confirm-title"></h2><p></p><div class="pa-confirm-actions"><button type="button" data-cancel>Ləğv et</button><button type="button" data-confirm></button></div></section>';
   d.querySelector('h2').textContent=title;d.querySelector('p').textContent=String(message||'Bu əməliyyatı davam etdirmək istəyirsiniz?');const ok=d.querySelector('[data-confirm]');ok.textContent=confirmLabel;ok.classList.toggle('danger',danger);
   let settled=false;const done=value=>{if(settled)return;settled=true;if(d.open)d.close();d.remove();resolve(value);};
   d.querySelector('[data-cancel]').onclick=()=>done(false);ok.onclick=()=>done(true);d.addEventListener('cancel',event=>{event.preventDefault();done(false);});document.body.append(d);d.showModal();d.querySelector('[data-cancel]').focus();
  });
 }
 function showPrompt({title='Məlumat daxil edin',message='',placeholder=''}={}){
  return new Promise(resolve=>{
   const d=document.createElement('dialog');d.className='pa-confirm-dialog';d.setAttribute('aria-labelledby','pa-prompt-title');
   d.innerHTML='<section><h2 id="pa-prompt-title"></h2><p></p><label class="pa-prompt-label"><textarea rows="4"></textarea></label><div class="pa-confirm-actions"><button type="button" data-cancel>Ləğv et</button><button type="button" data-confirm>Təsdiqlə</button