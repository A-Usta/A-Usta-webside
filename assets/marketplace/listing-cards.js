/* V169F.2B — shared presentation shell; persistence, fetching and eligibility stay external. */
(function(){
'use strict';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function text(value){
  if(Array.isArray(value))return value.map(text).filter(Boolean).join(', ');
  if(typeof value!=='string'&&typeof value!=='number')return '';
  if(typeof value==='number'&&!Number.isFinite(value))return '';
  const result=String(value).trim();return /^(null|undefined|\[object Object\]|N\/A)$/i.test(result)?'':result;
}
const number=value=>(typeof value==='number'||typeof value==='string')&&String(value).trim()!==''&&Number.isFinite(Number(value));
const digits=value=>new Intl.NumberFormat('az-AZ',{maximumFractionDigits:2}).formatToParts(Number(value)).map(part=>part.type==='group'?' ':part.value).join('');
function money(value,currency){return number(value)&&Number(value)>0?digits(value)+' '+(text(currency)||'AZN'):'';}
const partsFormat=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Baku',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
function dateParts(date){return Object.fromEntries(partsFormat.formatToParts(date).map(p=>[p.type,p.value]));}
function publication(item){
  // All timestamps come from the public server listing DTO. Use the most recent
  // actual publication/update, never the browser clock as a listing timestamp.
  const times=[item?.updated_at,item?.published_at,item?.created_at]
    .filter(value=>typeof value==='string'&&/\d{2}:\d{2}.*(?:Z|[+-]\d{2}:?\d{2})$/i.test(value.trim())).map(value=>Date.parse(value)).filter(Number.isFinite);
  if(!times.length)return '';
  const p=dateParts(Math.max(...times)),today=dateParts(Date.now());
  const day=value=>Date.UTC(Number(value.year),Number(value.month)-1,Number(value.day));
  const elapsed=(day(today)-day(p))/86400000;
  const label=elapsed===0?'bugün':elapsed===1?'dünən':`${p.day}.${p.month}.${p.year},`;
  return `${label} ${p.hour}:${p.minute}`;
}
function location(item){
  const details=item?.details&&typeof item.details==='object'&&!Array.isArray(item.details)?item.details:{};
  const explicit=[item?.city,item?.city_name,item?.location_city,details.city,details.city_name].map(text).find(Boolean);
  const raw=(explicit||text(item?.region)).split(/[|,]/,1)[0].trim();
  // Canonical city labels; never append the district/address to a card.
  const aliases=[['Bakı',/^(?:bakı|baki|baku)(?:\s|$)/i],['Sumqayıt',/^(?:sumqayıt|sumqayit)(?:\s|$)/i],['Gəncə',/^(?:gəncə|gence)(?:\s|$)/i]];
  return aliases.find(([,pattern])=>pattern.test(raw))?.[0]||raw;
}
function locationRow(item){
  const city=location(item),posted=publication(item);
  return city||posted?`<div class="austa-card-location-time">${city?`<span class="austa-card-city" title="${esc(city)}">${esc(city)}</span>`:''}${city&&posted?'<span class="austa-card-location-separator" aria-hidden="true">,</span>':''}${posted?`<span class="austa-card-posted">${esc(posted)}</span>`:''}</div>`:'';
}
function mileage(value){return number(value)&&Number.isInteger(Number(value))&&Number(value)>=0?digits(value)+' km':'';}
function vehicleSummary(item){
  const source=text(item.engine_volume)||text(item.engine),match=source.match(/\d+(?:[.,]\d+)?/);
  let raw=match?Number(match[0].replace(',','.')):NaN;
  if(Number.isFinite(raw)&&raw>20)raw/=1000;
  const engine=Number.isFinite(raw)&&raw>0?`${raw.toFixed(1)} L`:'';
  return [text(item.year),engine,mileage(item.mileage)].filter(Boolean);
}
function deposit(value){return number(value)&&Number(value)>0?digits(value)+' AZN depozit':'';}
function dealerAttributes(item,details){
  return [['credit_available','Kredit'],['leasing_available','Lizinq'],['barter_available','Barter'],['delivery_available','Çatdırılma']]
    .filter(([key])=>item[key]===true||details[key]===true).map(([,label])=>label);
}
function content(type,item){
  const d=item.details&&typeof item.details==='object'&&!Array.isArray(item.details)?item.details:{};
  const brandModel=[text(item.brand),text(item.model)].filter(Boolean).join(' ');
  const condition={new:'Yeni',used:'İşlənmiş'}[item.condition]||text(item.condition);
  let title=text(item.title)||brandModel,summary=[],price=money(item.price,item.currency),business=false;
  switch(type){
    case 'cars':
      title=brandModel||text(item.title);summary=vehicleSummary(item);
      price=money(item.price,'AZN');break;
    case 'rent':
      title=brandModel||text(item.title);summary=[text(item.year),text(item.rental_type),deposit(item.deposit),mileage(item.mileage)];
      price=money(item.daily_price,'AZN')?(money(item.daily_price,'AZN')+' / gün'):'';break;
    case 'parts':title=text(item.title)||text(d.part_name)||brandModel;summary=[text(d.compatibility)||brandModel,text(d.oem)?'OEM '+text(d.oem):'',condition,text(d.stock)];break;
    case 'accessories':title=text(item.title)||text(d.accessory_name)||brandModel;summary=[brandModel,condition,text(d.stock)];break;
    case 'moto':summary=[text(d.moto_type),text(item.year),text(d.mileage),condition];break;
    case 'special':summary=[text(d.special_type),text(item.year),text(d.work_hours),text(d.sale_rent)];break;
    case 'bus':summary=[text(item.year),text(d.capacity),text(d.sale_rent)];break;
    case 'water':summary=[text(d.water_type),text(item.year),text(d.engine),condition];break;
    case 'caravan':summary=[text(d.caravan_type),text(item.year),text(d.beds),text(d.sale_rent)];break;
    case 'trailer':summary=[text(d.trailer_type),text(item.year),text(d.load_capacity),condition];break;
    case 'plate':title=text(d.plate_number)||text(item.title);summary=[text(d.plate_series),text(d.document_status)];break;
    case 'service':case 'usta':
      business=true;title=type==='usta'?(text(item.name)||text(item.title)):(text(item.title)||text(item.specialty)||'Avtoservis xidməti');summary=type==='usta'?[text(item.specialty),text(item.services),text(item.experience),text(item.working_hours)]:[];
      price=money(item.price,item.currency)||text(d.price_policy)||text(item.price_policy);break;
    case 'dealer':{
      // Historical salon directory entries are not vehicles. Never invent a model, year or price.
      const vehicle={brand:item.brand||d.brand,model:item.model||d.model,year:item.year||d.year,engine_volume:item.engine_volume||d.engine_volume,mileage:item.mileage??d.mileage};
      business=true;title=[text(vehicle.brand),text(vehicle.model)].filter(Boolean).join(' ')||'Avtomobil satış təklifi';summary=vehicleSummary(vehicle);price=money(item.price??d.price,item.currency||d.currency);break;
    }
    case 'leasing':case 'insurance':case 'sober_driver':{
      const generic={leasing:'Lizinq təklifi',insurance:'Sığorta təklifi',sober_driver:'Ayıq sürücü xidməti'}[type];
      title=text(item.title)||generic;
      if(text(d.company_name)&&title===text(d.company_name)&&(d.tax_id||d.legal_name||d.website||d.email))title=generic;
      summary=[];price=money(item.price??d.minimum_order_price,item.currency||d.currency);break;
    }
  }
  return {title,price,business,summary:[...new Set(summary.map(text).filter(Boolean))]};
}
function attributes(type,item){
  if(type!=='moto'&&type!=='dealer'&&(type!=='cars'||item.listing_type!=='sale'))return '';
  const moto=type==='moto'?window.AUSTA_LISTING_ATTRIBUTES?.parse('moto',item.description).answers||{}:{};
  const icon=(kind,label,svg)=>`<span class="austa-card-attribute ${kind}" title="${label}" aria-label="${label}" role="img">${svg}</span>`;
  const barter='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M16 8a6 6 0 0 0-10.5-3L3 8m0 0V3m0 5h5M4 12a6 6 0 0 0 10.5 3L17 12m0 0v5m0-5h-5"/></svg>';
  const credit='<svg viewBox="0 0 20 20" aria-hidden="true"><text x="10" y="15" text-anchor="middle" font-size="16" font-family="Arial,sans-serif" font-weight="800" fill="currentColor">%</text></svg>';
  return `<div class="austa-card-attributes">${item.credit_available===true||moto.credit==='Bəli'||type==='dealer'&&item.details?.credit_available===true?icon('credit','Kredit mümkündür',credit):''}${item.barter_available===true||moto.barter==='Bəli'||type==='dealer'&&item.details?.barter_available===true?icon('barter','Barter mümkündür',barter):''}</div>`;
}
function promotion(item,candidate){
  // A caller may request a promotion slot, but the listing remains authoritative.
  if(String(item.promotion_type||'').toLowerCase()!==candidate||item.status!=='active')return '';
  // Defensive display guard, matching the existing strict Home date contract.
  const start=Date.parse(item.promotion_started_at),end=Date.parse(item.promotion_until),now=Date.now();
  if(!['premium','vip'].includes(candidate)||!Number.isFinite(start)||!Number.isFinite(end)||start>now||end<=now)return '';
  const premium='<svg viewBox="0 0 20 18" aria-hidden="true"><path d="M2 5.5 6.2 8.4 10 2.3l3.8 6.1L18 5.5l-1.4 9.1H3.4L2 5.5Z"/><path class="austa-crown-cutout" d="m6.8 8.9 3.2-4.7 3.2 4.7-.7 4H7.5l-.7-4Z"/><path d="M4 16.2h12"/></svg>';
  const vip='<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M9 1 17 5.5 9 17 1 5.5 9 1Z"/><path class="austa-vip-letter" d="M5.7 6.1h1.8L9 10l1.5-3.9h1.8L9.8 12.6H8.2L5.7 6.1Z"/></svg>';
  const label=candidate==='premium'?'Premium':'VIP',icon=candidate==='premium'?premium:vip;
  return `<span class="austa-card-promotion-group" role="img" aria-label="${label}" title="${label}"><span class="austa-card-promotion ${candidate}">${icon}</span></span>`;
}
function hasAccident(item,type){
  const value=item.damage_condition?.accident??item.details?.damage_accident??item.damage_accident??item.details?.accident??item.accident??window.AUSTA_LISTING_ATTRIBUTES?.parse(type,item.description).answers.damage;
  if(value===true||value===1)return true;
  return ['accident','damaged','yes','true','qəzalı','qezali','vuruğu var','zədəlidir'].includes(text(value).toLocaleLowerCase('az-AZ').trim());
}
function statusBadges(type,item,sellerId,orderByRequest,profileOverride,vin=false){
  const api=window.AUSTA_SELLER_IDENTITY,profile=profileOverride||api?.getForListing({seller_profile_id:sellerId}),verifiedLabel=api?.label(profile)||'';
  const items=[];
  const add=(kind,label,markup)=>items.push(`<span class="austa-card-status-badge ${kind}">${markup||esc(label)}</span>`);
  const dealer=type==='dealer'||(verifiedLabel&&profile.business_type==='dealer');
  if(dealer){const label=type==='rent'?'Rent a Car':'Avtosalon';add('dealer',label,verifiedLabel&&profile.business_type==='dealer'?sellerHtml(profile,label,type):'');}
  else if(verifiedLabel)add('business',verifiedLabel,sellerHtml(profile,verifiedLabel,type));
  if(orderByRequest&&verifiedLabel&&profile.business_type==='dealer')add('order','Sifarişlə');
  if(profile?.business_type==='dealer'&&api?.isOfficial(profile)===true)add('official','Rəsmi');
  if(vin)items.push('<span class="austa-card-vin" title="VIN-kod mövcuddur">VIN</span>');
  if(['cars','rent','moto','special','bus','water','caravan','trailer'].includes(type)&&hasAccident(item,type))add('damaged','Qəzalı');
  return items.length?`<div class="austa-card-status-badges" aria-label="Elan nişanları">${items.join('')}</div>`:'';
}
function sellerHtml(profile,label,type){
  if(profile.business_type==='usta')return esc(label);
  return `<button type="button" class="austa-card-seller-label austa-card-seller-link" data-austa-seller-page="${esc(profile.id)}" data-austa-seller-listing-type="${type==='rent'?'rent':type==='cars'?'sale':'all'}" aria-label="${esc((text(profile.display_name)||label)+' — Biznes profilinə bax')}">${esc(label)}</button>`;
}
function render(typeValue,item,options={}){
  const type=typeValue==='parts'&&item._category==='accessories'?'accessories':typeValue==='mechanic'?'usta':typeValue==='dealer'&&item._source==='vehicle'&&item.listing_type==='sale'?'cars':typeValue,c=content(type,item),home=options.home===true,id=text(item.id);
  const klass=home?'austa-v151-card':'austa-v154-card',mediaClass=home?'austa-v151-media':'austa-v154-media';
  const connection=home?`data-austa-v151-listing-id="${esc(id)}" data-austa-v151-listing-type="${esc(type)}"`:`data-austa-v154-id="${esc(id)}" data-austa-v154-type="${esc(type)}"`;
  const image=text(item._austaV151Image),sellerId=text(item.seller_profile_id),sale=type==='cars'&&item.listing_type==='sale',rental=type==='rent'&&item.listing_type==='rent';
  const motoAnswers=type==='moto'?window.AUSTA_LISTING_ATTRIBUTES?.parse('moto',item.description).answers||{}:{};
  const vin=Boolean(motoAnswers.vin_present==='Bəli'||sale&&(item.vin_available===true||window.AUSTA_VEHICLE_VIN?.valid(item.vin)));
  const orderByRequest=(type==='dealer'||sale)&&(item.details?.order_type==='order'||item.details?.order_type==='Sifarişlə'||item.order_type==='order'||item.order_by_request===true||window.AUSTA_LISTING_ATTRIBUTES?.parse('cars',item.description).answers.order_type==='Sifarişlə');
  const badges=statusBadges(type,item,sellerId,orderByRequest,undefined,vin);
  const sellerApi=window.AUSTA_SELLER_IDENTITY,sellerProfile=sellerApi?.getForListing({seller_profile_id:sellerId});
  const verifiedDealer=Boolean(sellerProfile?.business_type==='dealer'&&sellerApi?.label(sellerProfile));
  const price=c.price?`<div class="austa-card-price">${esc(c.price)}</div>`:'';
  const source=window.AUSTA_MARKETPLACE_CARD_DATA.source?.(type);
  const target=source&&id&&window.AUSTA_LISTING_DETAIL?.url?new URL(window.AUSTA_LISTING_DETAIL.url(id,source)):null;
  if(target)target.searchParams.set('austa_detail','1');
  const title=c.title?`<h3 class="austa-card-title" title="${esc(c.title)}">${target?`<a href="${esc(target.href)}" target="_blank" rel="noopener" data-v425-detail-link>${esc(c.title)}</a>`:esc(c.title)}</h3>`:'';
  // A business dossier belongs to the profile/detail, never beneath the home photo.
  const publicSummary=c.summary;
  const summary=publicSummary.length?`<div class="austa-card-summary">${publicSummary.map(value=>`<span class="austa-card-summary-item" title="${esc(value)}">${esc(value)}</span>`).join('')}</div>`:'';
  return `<article class="${klass} austa-market-card${orderByRequest&&verifiedDealer?' order-by-request':''}" data-card-category="${esc(type)}" data-card-order="${orderByRequest}" data-card-vin="${vin}" data-card-damaged="${['cars','rent','moto','special','bus','water','caravan','trailer'].includes(type)&&hasAccident(item,type)}" ${connection}>
    <div class="${mediaClass} austa-card-media">
      ${image?`<img src="${esc(image)}" alt="${esc(c.title)}" loading="lazy" decoding="async" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><div class="austa-card-no-image" hidden>Şəkil mövcud deyil</div>`:`<div class="austa-card-no-image">${item._austaV435MediaPending?'Şəkil yüklənir…':'Şəkil mövcud deyil'}</div>`}
      <div class="austa-card-upper-overlay">${attributes(type,item)}</div>${badges||'<div class="austa-card-status-badges" aria-label="Elan nişanları" hidden></div>'}${window.AUSTA_MARKETPLACE_CARD_DATA.heart(type,item)}
      <div class="austa-card-lower-overlay"><span hidden data-card-seller="${esc(sellerId)}" data-card-seller-sale="${sale}" data-card-seller-rental="${rental}"></span>${promotion(item,options.promotion)}</div>
    </div>
    <div class="austa-card-content">${price}${title}${summary}${locationRow(item)}</div>
  </article>`;
}
let scheduled=false;const tokens=new WeakMap();
const cardKey=card=>card?JSON.stringify([card.dataset.austaV151ListingId||card.dataset.austaV154Id,card.dataset.austaV154Type||'cars']):'';
function refreshSellers(){
  scheduled=false;const api=window.AUSTA_SELLER_IDENTITY;if(!api)return;
  const slots=[...document.querySelectorAll('.austa-market-card [data-card-seller]')].filter(slot=>slot.dataset.cardSeller);
  const records=slots.map(slot=>{const token={},card=slot.closest('.austa-market-card');tokens.set(slot,token);return {slot,card,key:cardKey(card),id:slot.dataset.cardSeller,sale:slot.dataset.cardSellerSale,rental:slot.dataset.cardSellerRental,token};});
  void api.hydrate(records.map(r=>({seller_profile_id:r.id}))).then(()=>{
    records.forEach(({slot,card,key,id,sale,rental,token})=>{if(slot.isConnected&&slot.closest('.austa-market-card')===card&&cardKey(card)===key&&slot.dataset.cardSeller===id&&slot.dataset.cardSellerSale===sale&&slot.dataset.cardSellerRental===rental&&tokens.get(slot)===token){const type=card.dataset.cardCategory||'cars',order=card.dataset.cardOrder==='true',damaged=card.dataset.cardDamaged==='true',box=card.querySelector('.austa-card-status-badges'),profile=api.getForListing({seller_profile_id:id});if(box){const badgeMarkup=statusBadges(type,{listing_type:type==='cars'?'sale':'',damage_condition:{accident:damaged?'accident':'no_accident'}},id,order,profile,card.dataset.cardVin==='true').replace(/^<div[^>]*>|<\/div>$/g,'');if(box.innerHTML!==badgeMarkup)box.innerHTML=badgeMarkup;box.hidden=!box.childElementCount;}}});
  }).catch(error=>console.warn('A-USTA card seller:',error?.message));
}
function start(){
  document.addEventListener('click',event=>{
    const link=event.target.closest?.('a[data-v425-detail-link]');if(!link)return;
    event.stopImmediatePropagation();
    // Production uses the native anchor navigation directly; TEST alone needs
    // a same-origin blank tab to copy its session-scoped public anon key.
    if(new URL(link.href,location.href).searchParams.get('austa_env')!=='test')return;
    event.preventDefault();
    const target=window.open('about:blank','_blank');if(!target)return;
    try{
      if(new URL(link.href,location.href).searchParams.get('austa_env')==='test'){
        const key=sessionStorage.getItem('austa:test:anon-key:v1');if(key)target.sessionStorage.setItem('austa:test:anon-key:v1',key);
      }
      target.opener=null;target.location.replace(link.href);
    }catch{target.close();}
  },true);
  // Non-control card clicks open the real listing link in a new tab.
  document.addEventListener('click',event=>{
    const card=event.target.closest?.('.austa-market-card');
    if(!card||event.target.closest('button,a,input,select,textarea,[role="button"],[contenteditable="true"]'))return;
    const link=card.querySelector('[data-v425-detail-link]');if(!link)return;
    event.preventDefault();event.stopImmediatePropagation();link.click();
  },true);
  const schedule=()=>{if(!scheduled){scheduled=true;setTimeout(refreshSellers,0);}};
  new MutationObserver(records=>{if(records.some(r=>[...r.addedNodes].some(n=>n.nodeType===1&&(n.matches?.('.austa-market-card')||n.querySelector?.('.austa-market-card')))))schedule();}).observe(document.body,{childList:true,subtree:true});
  schedule();
}
window.AUSTA_LISTING_CARDS=Object.freeze({render,content,publication,locationRow,attributes,promotion});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
