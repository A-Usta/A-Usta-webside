/* V4.7.3: accessible e-mail auth surface backed by the existing Supabase client. */
(function(){
 'use strict';
 const RED='#FF0000',GREEN='#176244';
 let dialog=null,mode='signin',busy=false;
 let phoneFlow=false,phoneReady=false,phoneRequest=null,phoneEpoch=0,lastPhoneSend=0;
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
   d.innerHTML='<section><h2 id="pa-prompt-title"></h2><p></p><label class="pa-prompt-label"><textarea rows="4"></textarea></label><div class="pa-confirm-actions"><button type="button" data-cancel>Ləğv et</button><button type="button" data-confirm>Təsdiqlə</button></div></section>';
   d.querySelector('h2').textContent=title;d.querySelector('p').textContent=message;const input=d.querySelector('textarea');input.placeholder=placeholder;let settled=false;const done=value=>{if(settled)return;settled=true;if(d.open)d.close();d.remove();resolve(value);};
   d.querySelector('[data-cancel]').onclick=()=>done(null);d.querySelector('[data-confirm]').onclick=()=>done(input.value.trim());d.addEventListener('cancel',event=>{event.preventDefault();done(null);});document.body.append(d);d.showModal();input.focus();
  });
 }
 function ensure(){
  if(dialog?.isConnected)return dialog;
  dialog=document.createElement('dialog');dialog.id='austaWebAuthDialog';dialog.className='pa-auth-dialog';dialog.setAttribute('aria-labelledby','pa-auth-title');dialog.innerHTML=`
   <style>#austaWebAuthDialog [hidden]{display:none!important}#austaWebAuthDialog [name=wa_legal]{width:18px;min-height:18px;height:18px;padding:0;accent-color:#FF0000}#austaWebAuthDialog .pa-whatsapp-submit{min-height:44px;border:1px solid #FF0000;border-radius:9px;background:#FF0000;color:#fff;font:inherit;font-weight:700;cursor:pointer}#austaWebAuthDialog .pa-whatsapp-submit:disabled{opacity:.65;cursor:wait}</style>
   <section class="pa-auth-card">
    <button class="pa-auth-close" type="button" aria-label="Bağla">×</button>
    <img class="pa-auth-logo" src="mobile/assets/icon.png" alt="A-USTA loqosu">
    <p class="pa-auth-eyebrow">A-USTA HESABI</p><h2 id="pa-auth-title">Hesabınıza daxil olun</h2>
    <p class="pa-auth-intro">Elanlarınızı, sifarişlərinizi və hesab məlumatlarınızı təhlükəsiz idarə edin.</p>
    <div class="pa-auth-tabs" role="tablist" aria-label="Hesab əməliyyatı"><button type="button" role="tab" data-mode="signin">Daxil ol</button><button type="button" role="tab" data-mode="signup">Qeydiyyatdan keç</button></div>
    <form novalidate><div data-signup-fields hidden><label>Ad və soyad<input name="full_name" type="text" autocomplete="name" maxlength="120" placeholder="Adınız və soyadınız"><small data-error="full_name"></small></label><label>Mobil telefon (+994)<input name="phone" type="tel" autocomplete="tel" inputmode="tel" placeholder="+994 XX XXX XX XX" maxlength="20"><small data-error="phone"></small></label></div><label>E-poçt ünvanı<input name="email" type="email" autocomplete="email" required inputmode="email" placeholder="ad@example.com"><small data-error="email"></small></label>
     <label data-password-label>Parol <span class="pa-password-wrap"><input name="password" type="password" autocomplete="current-password" required minlength="8" placeholder="Ən azı 8 simvol"><button type="button" data-toggle-password aria-label="Parolu göstər">Göstər</button></span><small data-error="password"></small><meter data-password-strength min="0" max="4" value="0" hidden style="width:100%;height:8px"></meter><small data-password-strength-label hidden></small></label>
     <label data-password-confirm-label hidden>Parolu təkrarlayın<input name="password_confirm" type="password" autocomplete="new-password" minlength="8" placeholder="Parolu yenidən daxil edin"><small data-error="password_confirm"></small></label>
     <label data-legal-consent hidden class="pa-auth-consent" style="grid-template-columns:20px minmax(0,1fr);align-items:start;gap:8px;color:#41474f;font-size:12px;font-weight:500;line-height:1.5"><input name="legal_consent" type="checkbox" style="width:18px;min-height:18px;height:18px;margin:1px 0;padding:0;accent-color:#FF0000"><span>Məxfilik siyasəti və istifadə şərtlərinin layihəsini oxudum. Bu qeyd hüquqi qüvvədə olan şərtləri qəbul etmək deyil; yekun mətn təsdiq gözləyir. <a href="info/privacy.html" target="_blank" rel="noopener">Məxfilik</a> · <a href="info/terms.html" target="_blank" rel="noopener">Razılaşma</a></span></label><small data-error="legal_consent"></small>
     <button class="pa-auth-submit" type="submit">Daxil ol</button>
    </form>
    <button type="button" class="pa-auth-google" data-google-auth style="display:block;width:100%;min-height:44px;margin-top:10px;border:1px solid #d8dade;border-radius:9px;background:#fff;color:#202124;font:inherit;font-weight:700;cursor:pointer">Google ilə davam et</button>
    <button type="button" data-whatsapp-toggle hidden class="pa-auth-reset">WhatsApp kodu ilə davam et</button>
    <form data-whatsapp-form hidden novalidate>
     <p>WhatsApp-a gələn kodla daxil olun. Mövcud e-poçt hesabına telefon bağlamaq üçün əvvəlcə həmin hesaba daxil olun və təhlükəsizlik bölməsindən istifadə edin.</p>
     <label data-wa-signup hidden>Ad və soyad<input name="wa_name" autocomplete="name" maxlength="120"></label>
     <label>Mobil nömrə (+994)<input name="wa_phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" placeholder="+994 XX XXX XX XX"></label>
     <label data-wa-code hidden>6 rəqəmli WhatsApp kodu<input name="wa_code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}"></label>
     <label data-wa-signup hidden><input name="wa_legal" type="checkbox"> Məxfilik və istifadə şərtlərinin layihəsi ilə tanış oldum. Yekun mətn təsdiq gözləyir. <a href="info/privacy.html" target="_blank" rel="noopener">Məxfilik</a> · <a href="info/terms.html" target="_blank" rel="noopener">Razılaşma</a></label>
     <button type="button" data-wa-send class="pa-whatsapp-submit">WhatsApp ilə kod al</button>
     <button type="submit" data-wa-verify hidden class="pa-whatsapp-submit">Kodu təsdiqlə</button>
    </form>
    <button type="button" class="pa-auth-reset" data-reset>Parolu unutdum</button>
    <div class="pa-auth-feedback" data-feedback hidden role="status" aria-live="polite"></div>
    <p class="pa-auth-privacy">Qeydiyyat e-poçt təsdiqi ilə aparılır. Parol A-USTA-dan Google-a ötürülmür.</p>
   </section>`;
  document.body.append(dialog);
  const form=dialog.querySelector('form'),email=form.elements.email,password=form.elements.password;
  dialog.querySelector('.pa-auth-close').onclick=()=>dialog.close();
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
  dialog.addEventListener('cancel',e=>{e.preventDefault();dialog.close();});
  dialog.querySelectorAll('[data-mode]').forEach(button=>button.onclick=()=>{if(!busy)setMode(button.dataset.mode);});
  dialog.querySelector('[data-toggle-password]').onclick=event=>{const visible=password.type==='password';password.type=visible?'text':'password';event.currentTarget.textContent=visible?'Gizlət':'Göstər';event.currentTarget.setAttribute('aria-label',visible?'Parolu gizlət':'Parolu göstər');};
  password.addEventListener('input',updatePasswordStrength);
  dialog.querySelector('[data-reset]').onclick=()=>setMode('reset');
  form.onsubmit=event=>{event.preventDefault();void submit();};
  dialog.querySelector('[data-google-auth]').onclick=()=>void googleSignIn();
  dialog.querySelector('[data-whatsapp-toggle]').onclick=()=>{if(busy)return;phoneFlow=!phoneFlow;resetPhone();renderPhone();clear();};
  dialog.querySelector('[data-wa-send]').onclick=()=>void sendPhoneCode();
  dialog.querySelector('[data-whatsapp-form]').onsubmit=event=>{event.preventDefault();void verifyPhoneCode();};
  dialog.querySelector('[name=wa_phone]').oninput=()=>{phoneRequest=null;dialog.querySelector('[name=wa_code]').value='';dialog.querySelector('[data-wa-code]').hidden=true;dialog.querySelector('[data-wa-verify]').hidden=true;};
  dialog.addEventListener('close',()=>{phoneEpoch++;phoneReady=false;phoneFlow=false;resetPhone();});
  return dialog;
 }
 function clear(){dialog.querySelectorAll('[data-error]').forEach(el=>el.textContent='');const box=dialog.querySelector('[data-feedback]');box.hidden=true;box.textContent='';box.dataset.kind='info';}
 function updatePasswordStrength(){const input=dialog?.querySelector('[name=password]'),meter=dialog?.querySelector('[data-password-strength]'),label=dialog?.querySelector('[data-password-strength-label]');if(!input||!meter||!label)return;const value=input.value;const score=[value.length>=8,/[a-z]/.test(value)&&/[A-Z]/.test(value),/\d/.test(value),/[^A-Za-z0-9]/.test(value)].filter(Boolean).length;meter.value=score;meter.hidden=mode!=='signup';label.hidden=mode!=='signup';label.textContent=['Zəif','Zəif','Orta','Yaxşı','Güclü'][score];}
 function setMode(next){phoneFlow=false;resetPhone();mode=next;const d=ensure();clear();d.dataset.mode=mode;const title=d.querySelector('#pa-auth-title'),submit=d.querySelector('.pa-auth-submit'),reset=d.querySelector('[data-reset]'),pass=d.querySelector('[name=password]'),passLabel=d.querySelector('[data-password-label]');d.querySelectorAll('[data-mode]').forEach(b=>{const active=b.dataset.mode===mode;b.setAttribute('aria-selected',String(active));b.classList.toggle('active',active);});
  const labels={signin:['Hesabınıza daxil olun','Daxil ol'],signup:['Yeni hesab yaradın','Qeydiyyatdan keç'],reset:['Parolu bərpa edin','Bərpa e-poçtu göndər'],review:['Sənədlərin yeni layihəsi','Tanışlığı təsdiqlə']};title.textContent=labels[mode][0];submit.textContent=labels[mode][1];passLabel.hidden=mode==='reset';reset.hidden=mode!=='signin';dialog.querySelector('[data-google-auth]').hidden=mode==='reset'||mode==='review';dialog.querySelector('.pa-auth-tabs').hidden=mode==='review';d.querySelector('form').elements.email.closest('label').hidden=mode==='review';passLabel.hidden=mode==='reset'||mode==='review';pass.required=mode!=='reset'&&mode!=='review';pass.autocomplete=mode==='signup'?'new-password':'current-password';dialog.querySelector('[data-signup-fields]').hidden=mode!=='signup';dialog.querySelector('[data-password-confirm-label]').hidden=mode!=='signup';dialog.querySelector('[data-password-confirm-label] input').required=mode==='signup';dialog.querySelector('[data-legal-consent]').hidden=mode!=='signup'&&mode!=='review';dialog.querySelector('[data-legal-consent] input').required=mode==='signup'||mode==='review';updatePasswordStrength();renderPhone();
 }
 // Readiness is a public boolean from this client's own project; no Meta token enters the browser.
 function resetPhone(){phoneRequest=null;phoneEpoch++;if(dialog){dialog.querySelector('[name=wa_code]').value='';dialog.querySelector('[data-wa-code]').hidden=true;dialog.querySelector('[data-wa-verify]').hidden=true;}}
 function renderPhone(){if(!dialog)return;const allowed=phoneReady&&(mode==='signin'||mode==='signup');if(!allowed)phoneFlow=false;dialog.querySelector('.pa-auth-privacy').hidden=phoneFlow;dialog.querySelector('form').hidden=phoneFlow;dialog.querySelector('[data-whatsapp-form]').hidden=!phoneFlow;dialog.querySelector('[data-whatsapp-toggle]').hidden=!allowed;dialog.querySelector('[data-whatsapp-toggle]').textContent=phoneFlow?'E-poçt ilə davam et':'WhatsApp kodu ilə davam et';dialog.querySelectorAll('[data-wa-signup]').forEach(el=>el.hidden=mode!=='signup');dialog.querySelector('[data-google-auth]').hidden=phoneFlow||mode==='reset'||mode==='review';dialog.querySelector('[data-reset]').hidden=phoneFlow||mode!=='signin';}
 async function phoneCapability(client){try{const base=new URL(client?.supabaseUrl);if(base.protocol!=='https:'&&base.hostname!=='localhost'&&base.hostname!=='127.0.0.1')return false;const response=await fetch(new URL('/functions/v1/whatsapp-send-sms',base),{headers:{accept:'application/json'},cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(5000)});return response.ok&&(await response.json())?.enabled===true;}catch{return false;}}
 async function refreshPhone(){const client=window.AUSTA_SUPABASE,epoch=phoneEpoch;const ready=await phoneCapability(client);if(epoch!==phoneEpoch||client!==window.AUSTA_SUPABASE||!dialog?.open)return;phoneReady=ready;renderPhone();}
 function azPhone(value){const raw=String(value||'').trim();if(!/^[+0-9 ()-]+$/.test(raw))return null;let digits=raw.replace(/\D/g,'');if(/^0\d{9}$/.test(digits))digits='994'+digits.slice(1);else if(/^\d{9}$/.test(digits))digits='994'+digits;return /^994\d{9}$/.test(digits)?'+'+digits:null;}
 function phoneContext(client,epoch){return dialog?.open&&phoneFlow&&client===window.AUSTA_SUPABASE&&epoch===phoneEpoch;}
 function phoneBusy(value){busy=value;dialog.querySelectorAll('[data-mode],[data-whatsapp-toggle],[data-wa-send],[data-wa-verify],[name=wa_phone],[name=wa_name],[name=wa_legal]').forEach(el=>el.disabled=value);}
 async function sendPhoneCode(){
  if(busy||!phoneReady||!phoneFlow)return;
  const client=window.AUSTA_SUPABASE,epoch=phoneEpoch,requestMode=mode,form=dialog.querySelector('[data-whatsapp-form]'),phone=azPhone(form.elements.wa_phone.value),fullName=form.elements.wa_name.value.trim();
  clear();if(!phone)return showMessage('Azərbaycan mobil nömrəsini düzgün daxil edin.','error');
  if(requestMode==='signup'&&(fullName.length<2||!form.elements.wa_legal.checked))return showMessage('Ad və soyadı daxil edin və sənədlərlə tanışlığı təsdiqləyin.','error');
  if(Date.now()-lastPhoneSend<60000)return showMessage('Yeni kod üçün 60 saniyə gözləyin.','info');
  phoneBusy(true);phoneRequest=null;
  try{
   if(!await phoneCapability(client))throw new Error('not ready');
   if(!phoneContext(client,epoch))return;
   const session=await client.auth.getSession();if(session.error||session.data?.session)throw new Error('existing session');
   if(!phoneContext(client,epoch))return;
   lastPhoneSend=Date.now(); // Also throttle failed/ambiguous sends; never automatically resend.
   const result=await client.auth.signInWithOtp({phone,options:{channel:'sms',shouldCreateUser:requestMode==='signup',...(requestMode==='signup'?{data:{austa_role:'customer',full_name:fullName,legal_documents_acknowledged:true,legal_document_version:'draft-2026-12-10'}}:{})}});
   if(!phoneContext(client,epoch))return;if(result.error)throw result.error;
   phoneRequest={client,phone,mode:requestMode};form.elements.wa_phone.value=phone;dialog.querySelector('[data-wa-code]').hidden=false;dialog.querySelector('[data-wa-verify]').hidden=false;showMessage('Kod sorğusu qəbul edildi. WhatsApp-a gələn 6 rəqəmli kodu daxil edin.','success');form.elements.wa_code.focus();
  }catch{if(phoneContext(client,epoch))showMessage('Kod göndərilməsi təsdiqlənmədi. Xidmətin aktivliyini və nömrəni yoxlayın. Mövcud e-poçt hesabınıza daxil olmusunuzsa, telefonu təhlükəsizlik bölməsindən bağlayın.','error');}
  finally{phoneBusy(false);}
 }
 async function verifyPhoneCode(){
  if(busy||!phoneFlow||!phoneRequest||phoneRequest.client!==window.AUSTA_SUPABASE)return;const request=phoneRequest,client=request.client,epoch=phoneEpoch,form=dialog.querySelector('[data-whatsapp-form]'),token=form.elements.wa_code.value.trim();
  if(!/^[0-9]{6}$/.test(token)||azPhone(form.elements.wa_phone.value)!==request.phone||mode!==request.mode)return showMessage('Nömrəni və 6 rəqəmli kodu yoxlayın.','error');
  phoneBusy(true);try{
   const before=await client.auth.getSession();if(before.error||before.data?.session)throw new Error('session changed');if(!phoneContext(client,epoch))return;
   const result=await client.auth.verifyOtp({phone:request.phone,token,type:'sms'});
   if(!phoneContext(client,epoch))return;if(result.error||!result.data?.session?.user)throw new Error('verification failed');
   const user=result.data.session.user;if(String(user.phone||'').replace(/^\+/,'')!==request.phone.slice(1))throw new Error('identity mismatch');
   form.elements.wa_code.value='';phoneRequest=null;
   const review=await client.rpc('austa_has_current_legal_draft_review');if(review.error)throw new Error('review unavailable');
   if(!phoneContext(client,epoch))return;
   if(review.data!==true){phoneBusy(false);setMode('review');showMessage('Məxfilik və istifadə şərtlərinin aktual layihəsi ilə tanışlığı təsdiqləyin.','info');return;}
   await completeAuth(client,user.id,()=>phoneContext(client,epoch));
  }catch{if(phoneContext(client,epoch))showMessage('Təsdiq tamamlanmadı. Kodun düzgünlüyünü və müddətini yoxlayın. Sessiya yaradılıbsa, hesabı yenidən açın.','error');}
  finally{phoneBusy(false);}
 }
 async function completeAuth(client,expectedUserId,valid=()=>true){
  const sessionResult=await client.auth.getSession();const user=sessionResult.data?.session?.user;if(sessionResult.error||!user||(expectedUserId&&user.id!==expectedUserId)||client!==window.AUSTA_SUPABASE)throw new Error('Aktiv giriş sessiyası bərpa olunmadı.');
  let role=user.user_metadata?.austa_role||'customer';const profile=await client.from('profiles').select('role,is_active').eq('id',user.id).maybeSingle();if(profile.error)throw new Error('Hesab profili oxunmadı.');if(profile.data?.is_active===false)throw new Error('Hesab aktiv deyil.');role=profile.data?.role||role;
  if(!valid()||client!==window.AUSTA_SUPABASE)return;
  window.localStorage.setItem('austa-account-role-v39',String(role));window.localStorage.setItem('austa-auth-user-id',user.id);
  window.AUSTA_PERSONAL_ACCOUNT?.bindAuth?.();window.AUSTA_V39_SHOW_ROLE?.(role);dialog.close();feedback('Giriş uğurla tamamlandı.','success');
 }
 function showMessage(message,type='info'){const box=dialog.querySelector('[data-feedback]');box.hidden=false;box.dataset.kind=type;box.setAttribute('role',type==='error'?'alert':'status');box.setAttribute('aria-live',type==='error'?'assertive':'polite');box.textContent=message;}
 async function submit(){if(busy)return;clear();const form=dialog.querySelector('form'),email=form.elements.email.value.trim().toLowerCase(),password=form.elements.password.value,submit=dialog.querySelector('.pa-auth-submit');let invalid=false;
  if(mode!=='review'&&!/^[^\s@]+@[^.\s@]+(?:\.[^.\s@]+)+$/i.test(email)){dialog.querySelector('[data-error=email]').textContent='Düzgün e-poçt ünvanı daxil edin.';invalid=true;}
  const fullName=form.elements.full_name.value.trim(),phone=form.elements.phone.value.trim(),passwordConfirm=form.elements.password_confirm.value;
  if(mode==='signup'&&fullName.length<2){dialog.querySelector('[data-error=full_name]').textContent='Ad və soyadı daxil edin.';invalid=true;}
  if(mode==='signup'&&!/^\+?994\s?\d{2}\s?\d{3}\s?\d{2}\s?\d{2}$/.test(phone.replace(/[()-]/g,''))){dialog.querySelector('[data-error=phone]').textContent='Mobil nömrəni +994 formatında daxil edin.';invalid=true;}
  if((mode==='signin'||mode==='signup')&&password.length<8){dialog.querySelector('[data-error=password]').textContent='Parol ən azı 8 simvol olmalıdır.';invalid=true;}
  if(mode==='signup'&&password!==passwordConfirm){dialog.querySelector('[data-error=password_confirm]').textContent='Parollar uyğun gəlmir.';invalid=true;}
  if((mode==='signup'||mode==='review')&&!form.elements.legal_consent.checked){dialog.querySelector('[data-error=legal_consent]').textContent='Davam etmək üçün sənədlərlə tanış olduğunuzu təsdiqləyin.';invalid=true;}
  if(invalid)return;
  const client=window.AUSTA_SUPABASE;if(!client?.auth){showMessage('Giriş xidməti hazır deyil. TEST/Production Supabase bağlantısı qurulmayıb; hesab yaradılmadı. Yenidən yükləyin və təkrar cəhd edin.','error');return;}
  busy=true;submit.disabled=true;submit.textContent=mode==='reset'?'Göndərilir…':'Yoxlanılır…';
  try{
   if(mode==='reset'){const result=await client.auth.resetPasswordForEmail(email,{redirectTo:new URL(location.pathname,location.origin).href});if(result.error)throw result.error;showMessage('Parolun bərpası üçün təlimat e-poçt ünvanınıza göndərildi. Gələnlər və spam qovluğunu yoxlayın.','success');return;}
   if(mode==='review'){const saved=await client.rpc('austa_record_current_legal_draft_review',{p_privacy_version:'draft-2026-12-10',p_terms_version:'draft-2026-12-10'});if(saved.error||saved.data!==true)throw new Error('Layihə ilə tanışlıq serverdə qeydə alınmadı.');}
   else if(mode==='signup'){
    const result=await client.auth.signUp({email:email.toLowerCase(),password,options:{data:{austa_role:'customer',full_name:fullName,phone:phone.replace(/\s/g,''),legal_documents_acknowledged:true,legal_document_version:'draft-2026-12-10'}}});if(result.error)throw result.error;
    if(!result.data?.session){setMode('signin');dialog.querySelector('[name=email]').value=email;showMessage('Qeydiyyat sorğusu qəbul edildi. E-poçt təsdiqi tələb olunur: məktubdakı linki açın, sonra bu səhifədə daxil olun. Spam qovluğunu da yoxlayın.','success');return;}
   }else if(mode==='signin'){const result=await client.auth.signInWithPassword({email,password});if(result.error)throw result.error;if(!result.data?.session)throw new Error('Giriş sessiyası yaradılmadı.');const review=await client.rpc('austa_has_current_legal_draft_review');if(review.error)throw new Error('Sənəd versiyası yoxlanılmadı. Bir qədər sonra yenidən cəhd edin.');if(review.data!==true){setMode('review');dialog.querySelector('[name=email]').value=email;showMessage('Məxfilik və istifadə şərtlərinin yeni layihə versiyasını nəzərdən keçirin. Bu qeyd hüquqi qüvvədə olan şərtlərin qəbulu deyil.','info');return;}}
   await completeAuth(client);
  }catch(error){const message=String(error?.message||'');if(/email not confirmed|email.*confirm|not confirmed/i.test(message)){showMessage('E-poçt ünvanı təsdiqlənməyib. E-poçtunuzdakı təsdiq linkini açın, sonra yenidən daxil olun.','error');}else if(/invalid login|invalid credentials|wrong password/i.test(message)){showMessage('E-poçt və ya parol yanlışdır. Məlumatları yoxlayıb yenidən cəhd edin.','error');}else if(/already registered|user exists|already been registered/i.test(message)){showMessage('Bu e-poçtla hesab mövcuddur. “Daxil ol” bölməsinə keçin və ya parolun bərpasını seçin.','error');}else showMessage(mode==='signup'?'Qeydiyyat tamamlanmadı. E-poçtu yoxlayın və bir qədər sonra yenidən cəhd edin.':'Əməliyyat tamamlanmadı. Bağlantını yoxlayın və yenidən cəhd edin.','error');}
  finally{busy=false;if(submit.isConnected){submit.disabled=false;submit.textContent=mode==='signin'?'Daxil ol':mode==='signup'?'Qeydiyyatdan keç':mode==='review'?'Tanışlığı təsdiqlə':'Bərpa e-poçtu göndər';}}
 }
 // OAuth must return to the exact allowlisted path, not a transient account hash
 // or a tracking query. Preserve TEST routing; never switch environments.
 const googleReturnKey='austa:google-oauth-return:v1';
 function authReturnUrl(){
  const target=new URL(location.pathname,location.origin);
  if(new URLSearchParams(location.search).get('austa_env')==='test')target.searchParams.set('austa_env','test');
  return target.href;
 }
 const hasOAuthResponse=()=>{const hash=new URLSearchParams(location.hash.slice(1)),query=new URLSearchParams(location.search);return hash.has('access_token')||hash.has('error')||query.has('code')||query.has('error');};
 const oauthResponseAtLoad=hasOAuthResponse();
 const oauthErrorAtLoad=new URLSearchParams(location.hash.slice(1)).has('error')||new URLSearchParams(location.search).has('error');
 async function finishGoogleReturn(){
  const client=window.AUSTA_SUPABASE;
  let pending;try{pending=sessionStorage.getItem(googleReturnKey);}catch{return;}
  if(!pending||pending!==authReturnUrl()||!oauthResponseAtLoad||!client?.auth)return;
  try{
   // The Supabase SDK consumes the callback and restores the session; never parse or store tokens here.
   if(oauthErrorAtLoad)throw new Error('OAuth provider declined');
   const result=await client.auth.getUser();
   if(result.error||!result.data?.user)throw new Error('OAuth session unavailable');
   const review=await client.rpc('austa_has_current_legal_draft_review');if(review.error)throw new Error('Legal document review status unavailable');
   window.AUSTA_PERSONAL_ACCOUNT?.bindAuth?.();if(review.data!==true){open({mode:'review'});showMessage('Məxfilik və istifadə şərtlərinin aktual layihəsini nəzərdən keçirin. Bu qeyd hüquqi qüvvədə olan şərtlərin qəbulu deyil.','info');return;}
   window.AUSTA_ACCOUNT_PAGE_V415?.open?.();
   feedback('Google ilə giriş uğurla tamamlandı.','success');
  }catch{
   window.AUSTA_ACCOUNT_PAGE_V415?.open?.();
   open();showMessage('Google hesabı təsdiqlənsə də giriş sessiyası bərpa olunmadı. Yenidən cəhd edin.','error');
  }finally{try{sessionStorage.removeItem(googleReturnKey);}catch{}}
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>void finishGoogleReturn(),{once:true});else void finishGoogleReturn();
 async function googleSignIn(){if(busy)return;const client=window.AUSTA_SUPABASE;if(!client?.auth?.signInWithOAuth){showMessage('Google ilə giriş hazırda qurulmayıb. Supabase Google OAuth parametrlərini yoxlayın.','error');return;}busy=true;const button=dialog.querySelector('[data-google-auth]');button.disabled=true;try{const redirectTo=authReturnUrl();sessionStorage.setItem(googleReturnKey,redirectTo);const result=await client.auth.signInWithOAuth({provider:'google',options:{redirectTo,skipBrowserRedirect:true}});if(result.error)throw result.error;if(!result.data?.url)throw new Error('OAuth redirect unavailable');location.assign(result.data.url);}catch(error){try{sessionStorage.removeItem(googleReturnKey);}catch{}showMessage('Google ilə giriş baş tutmadı. Bir qədər sonra yenidən cəhd edin.','error');}finally{busy=false;button.disabled=false;}}
 function open(options={}){if(busy)return;ensure();phoneReady=false;setMode(options.mode==='register'?'signup':options.mode==='review'?'review':'signin');dialog.showModal();dialog.querySelector('[name=email]').focus();void refreshPhone();}
 document.addEventListener('click',event=>{const button=event.target.closest?.('#austaAccountModal [data-action="login"]');if(!button)return;event.preventDefault();event.stopImmediatePropagation();open({mode:button.dataset.paAuthMode==='register'?'register':'signin'});},true);
 window.AUSTA_ACCOUNT_FEEDBACK=Object.freeze({show:feedback,confirm:showConfirm,prompt:showPrompt,openAuth:open});
})();
