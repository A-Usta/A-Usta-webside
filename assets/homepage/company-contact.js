/* Shared presentation for footer and information pages; no messaging, network or persistence. */
(function(){
'use strict';
const config=window.AUSTA_SITE_CONFIG;
if(!config)return;
const node=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;};
function mount(root=document){
 for(const n of root.querySelectorAll('[data-company-name]'))n.textContent=config.company.name;
 for(const host of root.querySelectorAll('[data-company-contact]')){
  if(host.dataset.contactBound==='1')continue;host.dataset.contactBound='1';
  const copy=node('div','austa-contact-copy');copy.append(node('strong','',config.company.name),node('p','',config.company.supportMessage));
  const links=node('div','austa-contact-links'),wa=node('a','austa-contact-whatsapp'),email=node('a','austa-contact-email');
  wa.href=config.company.whatsappHref;email.href=config.company.emailHref;
  if(host.dataset.companyContact==='promotion'){
   wa.setAttribute('aria-label','WhatsApp: '+config.company.whatsapp);wa.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12.04 2a9.82 9.82 0 0 0-8.38 14.96L2.3 22l5.2-1.36A9.9 9.9 0 1 0 12.04 2Zm0 17.98a8.1 8.1 0 0 1-4.12-1.12l-.3-.18-3.08.8.82-3-.2-.31A8.13 8.13 0 1 1 12.04 20Zm4.46-6.1c-.24-.12-1.43-.7-1.65-.78-.22-.08-.38-.12-.55.12-.16.24-.63.78-.77.94-.14.16-.28.18-.52.06-.24-.12-1.02-.38-1.94-1.2-.72-.64-1.2-1.43-1.34-1.67-.14-.24-.02-.37.1-.49.11-.1.24-.28.36-.42.12-.14.16-.24.24-.4.08-.16.04-.3-.02-.42-.06-.12-.54-1.3-.74-1.78-.2-.46-.4-.4-.55-.41h-.47c-.16 0-.42.06-.64.3-.22.24-.84.82-.84 2s.86 2.3.98 2.46c.12.16 1.7 2.6 4.12 3.64.58.25 1.03.4 1.38.5.58.18 1.1.15 1.51.09.46-.07 1.43-.58 1.63-1.14.2-.56.2-1.04.14-1.14-.06-.1-.22-.16-.46-.28Z"/></svg><span>'+config.company.whatsapp+'</span>';
   email.setAttribute('aria-label','E-poçt: '+config.company.email);email.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m3.5 7 8.5 6 8.5-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg><span>'+config.company.email+'</span>';
  }else{wa.textContent='WhatsApp: '+config.company.whatsapp;email.textContent='E-poçt: '+config.company.email;}
  wa.target='_blank';wa.rel='noopener noreferrer';email.addEventListener('click',event=>event.stopPropagation());const webmail=node('a','austa-contact-email-web','Gmail-də yaz');webmail.href='https://mail.google.com/mail/?view=cm&fs=1&to='+encodeURIComponent(config.company.email);webmail.target='_blank';webmail.rel='noopener noreferrer';links.append(wa,email,webmail);host.replaceChildren(copy,links);
 }
}
window.AUSTA_COMPANY_CONTACT=Object.freeze({mount});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>mount(),{once:true});else mount();
})();
