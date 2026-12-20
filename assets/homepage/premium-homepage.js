/* V3.5 composition only: retain existing nodes, listeners, data loaders and identifiers. */
(function(){
'use strict';
function mount(){
 const home=document.getElementById('home'),search=document.getElementById('austaHomeSearch');
 if(!home||!search)return;
 const promotion=document.getElementById('austaMobilePromotion');
 if(promotion){promotion.querySelector('h2').textContent='Hər şey bir tətbiqdə!';promotion.querySelector('.v34-mobile-copy>p:not(.v34-kicker)').textContent='A-USTA ilə elanları, avtomobillərinizi və servis tarixçənizi bir yerdən idarə edin.';}
 function arrange(){
  const market=document.getElementById('austaV151Marketplace');if(!market)return false;
  const videos=document.getElementById('austaSectorShowcases');
  if(!videos?.querySelector('#austaV22VideoGrid'))return false;
  // Keep Home's card styling while retaining the video section and its existing loaders.
  if(videos.parentElement!==home)home.append(videos);
  if(videos.nextElementSibling!==market)videos.after(market);
  market.setAttribute('aria-labelledby','v35PremiumTitle');
  if(!document.getElementById('v35PremiumTitle')){const h=document.createElement('h2');h.id='v35PremiumTitle';h.textContent='PREMİUM ELANLAR';market.prepend(h);const state=document.createElement('p');state.className='v35-premium-state';state.setAttribute('role','status');h.after(state);
   const update=()=>{const grids=market.querySelectorAll('.austa-v151-grid'),loader=document.getElementById('austaV151Loader'),retry=document.getElementById('austaV169ERetry'),end=document.getElementById('austaV151End');const loading=loader?.classList.contains('show'),failed=retry&&!retry.hidden,finished=end?.classList.contains('show');const text=[...grids].some(grid=>grid.children.length)||loading?'':failed?'Elanlar yüklənə bilmədi. Yenidən cəhd edin.':finished?'Hazırda göstəriləcək elan yoxdur.':'';if(state.textContent!==text)state.textContent=text;if(state.hidden!==!text)state.hidden=!text;};
   new MutationObserver(update).observe(market,{subtree:true,childList:true,attributes:true,attributeFilter:['style','class','hidden']});update();
  }
  if(window.AUSTA_V151_MARKETPLACE?.setHomeFilters&&window.AUSTA_CATEGORY_FILTERS&&!market.querySelector('#austaHomeCarFilters')){
   const apply=filters=>{window.AUSTA_CATEGORY_FILTERS.mount(market,'cars',filters,apply);window.AUSTA_V151_MARKETPLACE.setHomeFilters(filters);};
   window.AUSTA_CATEGORY_FILTERS.mount(market,'cars',{},apply);
  }
  return true;
 }
 if(!arrange()){const wait=new MutationObserver(()=>{if(arrange())wait.disconnect();});wait.observe(document.body,{childList:true,subtree:true});}
 function scope(){const category=document.getElementById('austaV151CategoryPage');document.documentElement.dataset.v35Home=category?.classList.contains('open')?'false':'true';}
 scope();const category=document.getElementById('austaV151CategoryPage');if(category)new MutationObserver(scope).observe(category,{attributes:true,attributeFilter:['class']});
 document.addEventListener('click',()=>requestAnimationFrame(scope));window.addEventListener('hashchange',scope);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();

/* V4.17 Home-only presentation: retain existing service and search handlers. */
(function(){
'use strict';
const assetBase=new URL('.',document.currentScript.src);
function removeBrandSearch(){
 const root=document.getElementById('austaV169DBrandCatalog');if(!root)return;
 root.querySelectorAll('.v34-brand-search,.v34-brand-result').forEach(node=>node.remove());
 root.querySelectorAll('.austa-v169d-brand').forEach(node=>{node.hidden=false;});
}
function useStoreArtwork(){
 const root=document.getElementById('austaMobilePromotion');if(!root)return;
 const items=[['App Store','assets/homepage/app-store-v417.jpg'],['Google Play','assets/homepage/google-play-v419.webp']];
 const badges=[...root.querySelectorAll('.v34-store')];
 if(badges.length!==items.length)return;
 badges.forEach((badge,index)=>{
  const [name,path]=items[index];if(badge.dataset.v417Artwork==='1')return;
  const image=document.createElement('img');image.src=new URL(path.replace(/^assets\/homepage\//,''),assetBase).href;image.alt=name;image.loading='eager';
  badge.replaceChildren(image);badge.classList.remove('v341-store-upcoming');badge.classList.add('v417-store-artwork');badge.removeAttribute('aria-disabled');badge.setAttribute('role','img');badge.setAttribute('aria-label',name+' — tətbiq mağazada yayımlanmayıb');badge.dataset.v417Artwork='1';
 });
}
function arrangeHomeCards(){
 const home=document.getElementById('home'),urgent=document.getElementById('austaTopUrgentV24');if(!home||!urgent)return false;
 const carcare=home.querySelector('.austa-carcarekiosk-link-wrap .austa-carcarekiosk-link')||home.querySelector('.austa-carcarekiosk-link');
 const cards=[urgent.querySelector('#v34MechanicEntry'),urgent.querySelector('[data-v22-top-title*="Evakuator"]'),urgent.querySelector('[data-v22-top-title*="Yük"]'),urgent.querySelector('#austaMapEntry'),urgent.querySelector('[data-austa-charging-open]'),carcare];
 if(cards.some(node=>!node))return false;
 const wrapper=carcare.closest('.austa-carcarekiosk-link-wrap');
 if(cards.some((card,index)=>urgent.children[index]!==card))for(const card of cards)urgent.append(card);
 wrapper?.remove();carcare.dataset.v417Diagnostic='true';carcare.setAttribute('aria-label','Avtomobilinizdəki problemi axtarın — CarCareKiosk');
 urgent.dataset.mapCards='six';urgent.dataset.v417Arranged='1';
 return true;
}
function mount(){
 removeBrandSearch();useStoreArtwork();
 const arranged=arrangeHomeCards();
 if(!arranged){const observer=new MutationObserver(()=>{removeBrandSearch();useStoreArtwork();if(arrangeHomeCards())observer.disconnect();});observer.observe(document.body,{childList:true,subtree:true});}
 const urgent=document.getElementById('austaTopUrgentV24');if(urgent)new MutationObserver(()=>{if(urgent.dataset.v417Arranged==='1'&&urgent.dataset.mapCards!=='six')urgent.dataset.mapCards='six';}).observe(urgent,{attributes:true,attributeFilter:['data-map-cards']});
 const directory=document.getElementById('austaV169DBrandCatalog');if(directory)new MutationObserver(removeBrandSearch).observe(directory,{childList:true,subtree:true});
 const promotion=document.getElementById('austaMobilePromotion');if(promotion)new MutationObserver(useStoreArtwork).observe(promotion,{childList:true,subtree:true});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
