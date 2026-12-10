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
   d.innerHTML='<section><h2 id="pa-prompt-title"></h2><p></p><label class="pa-prompt-label"><textarea rows="4"></textarea></label><div class="pa-confirm-actions"><button type="button" data-cancel>Ləğv et</button><button type="button" data-confirm>Təsdiqlə</button></div></section>';
   d.querySelector('h2').textContent=title;d.querySelector('p').textContent=message;const input=d.querySelector('textarea');input.placeholder=placeholder;let settled=false;const done=value=>{if(settled)return;settled=true;if(d.open)d.close();d.remove();resolve(value);};
   d.querySelector('[data-cancel]').onclick=()=>done(null);d.querySelector('[data-confirm]').onclick=()=>done(input.value.trim());d.addEventListener('cancel',event=>{event.preventDefault();done(null);});document.body.append(d);d.showModal();input.focus();
  });
 }
 function ensure(){
  if(dialog?.isConnected)return dialog;
  dialog=document.createElement('dialog');dialog.id='austaWebAuthDialog';dialog.className='pa-auth-dialog';dialog.setAttribute('aria-labelledby','pa-auth-title');dialog.innerHTML=`
   <section class="pa-auth-card">
    <button class="pa-auth-close" type="button" aria-label="Bağla">×</button>
    <img class="pa-auth-logo" src="mobile/assets/icon.png" alt="A-USTA loqosu">
    <p class="pa-auth-eyebrow">A-USTA HESABI</p><h2 id="pa-auth-title">Hesabınıza daxil olun</h2>
    <p class="pa-auth-intro">Elanlarınızı, sifarişlərinizi və hesab məlumatlarınızı təhlükəsiz idarə edin.</p>
    <div class="pa-auth-tabs" role="tablist" aria-label="Hesab əməliyyatı"><button type="button" role="tab" data-mode="signin">Daxil ol</button><button type="button" role="tab" data-mode="signup">Qeydiyyatdan keç</button></div>
    <form novalidate><div data-signup-fields hidden><label>Ad və soyad<input name="full_name" type="text" autocomplete="name" maxlength="120" placeholder="Adınız və soyadınız"><small data-error="full_name"></small></label><label>Mobil telefon (+994)<input name="phone" type="tel" autocomplete="tel" inputmode="tel" placeholder="+994 XX XXX XX XX" maxlength="20"><small data-error="phone"></small></label></div><label>Gmail ünvanı<input name="email" type="email" autocomplete="email" required inputmode="email" placeholder="ad@gmail.com"><small data-error="email"></small></label>
     <label data-password-label>Parol <span class="pa-password-wrap"><input name="password" type="password" autocomplete="current-password" required minlength="8" placeholder="Ən azı 8 simvol"><button type="button" data-toggle-password aria-label="Parolu göstər">Göstər</button></span><small data-error="password"></small><meter data-password-strength min="0" max="4" value="0" hidden style="width:100%;height:8px"></meter><small data-password-strength-label hidden></small></label>
     <label data-password-confirm-label hidden>Parolu təkrarlayın<input name="password_confirm" type="password" autocomplete="new-password" minlength="8" placeholder="Parolu yenidən daxil edin"><small data-error="password_confirm"></small></label>
     <label data-legal-consent hidden class="pa-auth-consent" style="grid-template-columns:20px minmax(0,1fr);align-items:start;gap:8px;color:#41474f;font-size:12px;font-weight:500;line-height:1.5"><input name="legal_consent" type="checkbox" style="width:18px;min-height:18px;height:18px;margin:1px 0;padding:0;accent-color:#FF0000"><span>Məxfilik siyasəti və istifadə şərtlərinin layihəsini oxudum. Bu qeyd hüquqi qüvvədə olan şərtləri qəbul etmək deyil; yekun mətn təsdiq gözləyir. <a href="info/privacy.html" target="_blank" rel="noopener">Məxfilik</a> · <a href="info/terms.html" target="_blank" rel="noopener">Razılaşma</a></span></label><small data-error="legal_consent"></small>
     <button class="pa-auth-submit" type="submit">Daxil ol</button>
    </form>
    <button type="button" class="pa-auth-google" data-google-auth style="display:block;width:100%;min-height:44px;margin-top:10px;border:1px solid #d8dade;border-radius:9px;background:#fff;color:#202124;font:inherit;font-weight:700;cursor:pointer">Google ilə davam et</button>
    <button type="button" class="pa-auth-reset" data-reset>Parolu unutdum</button>
    <div class="pa-auth-feedback" data-feedback hidden role="status" aria-live="polite"></div>
    <p class="pa-auth-privacy">Qeydiyyat Gmail təsdiqi ilə aparılır. Parol A-USTA-dan Google-a ötürülmür.</p>
   </section>`;
  document.body.append(dialog);
  const form=dialog.querySelector('form'),email=form.elements.email,password=form.elements.password;
  dialog.querySelector('.pa-auth-close').onclick=()=>dialog.close();
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
  dialog.addEventListener('cancel',e=>{e.preventDefault();dialog.close();});
  dialog.querySelectorAll('[data-mode]').forEach(button=>button.onclick=()=>setMode(button.dataset.mode));
  dialog.querySelector('[data-toggle-password]').onclick=event=>{const visible=password.type==='password';password.type=visible?'text':'password';event.currentTarget.textContent=visible?'Gizlət':'Göstər';event.currentTarget.setAttribute('aria-label',visible?'Parolu gizlət':'Parolu göstər');};
  password.addEventListener('input',updatePasswordStrength);
  dialog.querySelector('[data-reset]').onclick=()=>setMode('reset');
  form.onsubmit=event=>{event.preventDefault();void submit();};
  dialog.querySelector('[data-google-auth]').onclick=()=>void googleSignIn();
  return dialog;
 }
 function clear(){dialog.querySelectorAll('[data-error]').forEach(el=>el.textContent='');const box=dialog.querySelector('[data-feedback]');box.hidden=true;box.textContent='';box.dataset.kind='info';}
 function updatePasswordStrength(){const input=dialog?.querySelector('[name=password]'),meter=dialog?.querySelector('[data-password-strength]'),label=dialog?.querySelector('[data-password-strength-label]');if(!input||!meter||!label)return;const value=input.value;const score=[value.length>=8,/[a-z]/.test(value)&&/[A-Z]/.test(value),/\d/.test(value),/[^A-Za-z0-9]/.test(value)].filter(Boolean).length;meter.value=score;meter.hidden=mode!=='signup';label.hidden=mode!=='signup';label.textContent=['Zəif','Zəif','Orta','Yaxşı','Güclü'][score];}
 function setMode(next){mode=next;const d=ensure();clear();d.dataset.mode=mode;const title=d.querySelector('#pa-auth-title'),submit=d.querySelector('.pa-auth-submit'),reset=d.querySelector('[data-reset]'),pass=d.querySelector('[name=password]'),passLabel=d.querySelector('[data-password-label]');d.querySelectorAll('[data-mode]').forEach(b=>{const active=b.dataset.mode===mode;b.setAttribute('aria-selected',String(active));b.classList.toggle('active',active);});
  const labels={signin:['Hesabınıza daxil olun','Daxil ol'],signup:['Yeni hesab yaradın','Qeydiyyatdan keç'],reset:['Parolu bərpa edin','Bərpa e-poçtu göndər'],review:['Sənədlərin yeni layihəsi','Tanışlığı təsdiqlə']};title.textContent=labels[mode][0];submit.textContent=labels[mode][1];passLabel.hidden=mode==='reset';reset.hidden=mode!=='signin';dialog.querySelector('[data-google-auth]').hidden=mode==='reset'||mode==='review';dialog.querySelector('.pa-auth-tabs').hidden=mode==='review';d.querySelector('form').elements.email.closest('label').hidden=mode==='review';passLabel.hidden=mode==='reset'||mode==='review';pass.required=mode!=='reset'&&mode!=='review';pass.autocomplete=mode==='signup'?'new-password':'current-password';dialog.querySelector('[data-signup-fields]').hidden=mode!=='signup';dialog.querySelector('[data-password-confirm-label]').hidden=mode!=='signup';dialog.querySelector('[data-password-confirm-label] input').required=mode==='signup';dialog.querySelector('[data-legal-consent]').hidden=mode!=='signup'&&mode!=='review';dialog.querySelector('[data-legal-consent] input').required=mode==='signup'||mode==='review';updatePasswordStrength();
 }
 function showMessage(message,type='info'){const box=dialog.querySelector('[data-feedback]');box.hidden=false;box.dataset.kind=type;box.setAttribute('role',type==='error'?'alert':'status');box.setAttribute('aria-live',type==='error'?'assertive':'polite');box.textContent=message;}
 async function submit(){if(busy)return;clear();const form=dialog.querySelector('form'),email=form.elements.email.value.trim().toLowerCase(),password=form.elements.password.value,submit=dialog.querySelector('.pa-auth-submit');let invalid=false;
  if(mode!=='review'&&!/^\S+@\S+\.\S+$/.test(email)){dialog.querySelector('[data-error=email]').textContent='Düzgün e-poçt ünvanı daxil edin.';invalid=true;}
  if(mode==='signup'&&!/^[^\s@]+@gmail\.com$/i.test(email)){dialog.querySelector('[data-error=email]').textContent='Qeydiyyat üçün etibarlı @gmail.com ünvanı tələb olunur.';invalid=true;}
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
   const sessionResult=await client.auth.getSession();const user=sessionResult.data?.session?.user;if(!user)throw new Error('Aktiv giriş sessiyası bərpa olunmadı.');
   let role=user.user_metadata?.austa_role||'customer';const profile=await client.from('profiles').select('role,is_active').eq('id',user.id).maybeSingle();if(profile.error)throw new Error('Hesab profili oxunmadı. Sessiya saxlanılıb; yenidən yükləyib təkrar cəhd edin.');if(profile.data?.is_active===false)throw new Error('Hesab aktiv deyil. Dəstək xidməti ilə əlaqə saxlayın.');role=profile.data?.role||role;
   window.localStorage.setItem('austa-account-role-v39',String(role));window.localStorage.setItem('austa-auth-user-id',user.id);
   window.AUSTA_PERSONAL_ACCOUNT?.bindAuth?.();window.AUSTA_V39_SHOW_ROLE?.(role);
   dialog.close();feedback(mode==='signup'?'Hesab yaradıldı və giriş tamamlandı.':'Giriş uğurla tamamlandı.','success');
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
 function open(options={}){ensure();setMode(options.mode==='register'?'signup':options.mode==='review'?'review':'signin');dialog.showModal();dialog.querySelector('[name=email]').focus();}
 document.addEventListener('click',event=>{const button=event.target.closest?.('#austaAccountModal [data-action="login"]');if(!button)return;event.preventDefault();event.stopImmediatePropagation();open({mode:button.dataset.paAuthMode==='register'?'register':'signin'});},true);
 window.AUSTA_ACCOUNT_FEEDBACK=Object.freeze({show:feedback,confirm:showConfirm,prompt:showPrompt,openAuth:open});
})();
