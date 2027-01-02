/* V4.75: SEO metadata only; never touches auth, application routes or user data. */
(function(){
  'use strict';
  const url=new URL(window.location.href);
  const host=url.hostname.toLowerCase();
  const production=url.protocol==='https:'&&(host==='a-usta.az'||host==='www.a-usta.az');
  const pages=new Map([['/','/'],['/index.html','/'],['/info/','/info/'],['/info/index.html','/info/']]);
  const tracking=/^(utm_(source|medium|campaign|term|content|id)|gclid|fbclid|msclkid)$/i;
  const eligible=production&&pages.has(url.pathname)&&Array.from(url.searchParams.keys()).every(key=>tracking.test(key))&&!/^#(?:listing|access_token|refresh_token|error|code)=/i.test(url.hash);
  if(!eligible){
    const tag=document.createElement('meta');
    tag.name='robots';
    tag.content='noindex,follow';
    document.head.appendChild(tag);
    return;
  }
  const link=document.createElement('link');
  link.rel='canonical';
  link.href='https://a-usta.az'+pages.get(url.pathname);
  document.head.appendChild(link);
})();
