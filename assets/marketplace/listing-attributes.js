/* Public, category-specific listing answers. Human-readable storage uses existing
   description/about columns; no private JSON, schema changes or invented values. */
(function(){
'use strict';
const marker='\n\nA-USTA xüsusiyyətləri (v1):\n';
const yn=['Bəli','Xeyr'];
const vehicle=[['engine_cc','Mühərrik həcmi (sm³)','number'],['power','Mühərrik gücü (a.g.)','number'],['fuel','Yanacaq növü','select',['Benzin','Dizel','Elektrik','Hibrid','Qaz']],['gearbox','Sürətlər qutusu','select',['Mexaniki','Avtomat','Variator','Robot']],['drive','Ötürücü','select',['Arxa','Ön','Tam']],['color','Rəng','text'],['seats','Yerlərin sayı','number'],['damage','Vəziyyəti','select',['Vuruğu yoxdur','Zədəlidir','Bərpa olunub']],['paint','Rənglənib','select',yn],['market','Hansı bazar üçün yığılıb','text']];
const catalog={
 cars:[['history','Servis tarixçəsi mövcuddur','select',yn],['inspection','Texniki baxışın bitmə tarixi','date'],['owners','Əvvəlki sahiblərin sayı','number']],
 rent:[['min_days','Minimum icarə müddəti (gün)','number'],['min_age','Minimum sürücü yaşı','number'],['daily_limit','Günlük yürüş limiti (km)','number'],['insurance','Sığorta daxildir','select',yn],['delivery','Ünvana çatdırılma','select',yn]],
 moto:[...vehicle,['cooling','Soyutma sistemi','select',['Hava','Maye','Yağ']],['stroke','Mühərrik tipi','select',['2 takt','4 takt','Elektrik']]],
 parts:[['manufacturer','Hissə istehsalçısı','text'],['part_code','İstehsalçı kodu','text'],['origin','İstehsal ölkəsi','text'],['warranty','Zəmanət müddəti','text'],['delivery','Çatdırılma mövcuddur','select',yn]],
 accessories:[['manufacturer','İstehsalçı','text'],['material','Material','text'],['color','Rəng','text'],['compatibility','Uyğun avtomobillər','text'],['warranty','Zəmanət müddəti','text']],
 special:[['engine_cc','Mühərrik həcmi (sm³)','number'],['power','Mühərrik gücü (a.g.)','number'],['fuel','Yanacaq növü','select',['Dizel','Benzin','Elektrik']],['capacity','Yükgötürmə qabiliyyəti (kq)','number'],['reach','İş hündürlüyü (m)','number']],
 bus:[...vehicle,['doors','Qapıların sayı','number'],['standing','Ayaqüstü sərnişin tutumu','number']],
 water:[['length','Uzunluq (m)','number'],['width','En (m)','number'],['power','Mühərrik gücü (a.g.)','number'],['passengers','Sərnişin tutumu','number'],['hull','Korpus materialı','text']],
 caravan:[['length','Uzunluq (m)','number'],['weight','Çəki (kq)','number'],['seats','Yerlərin sayı','number'],['bathroom','Sanitar qovşaq','select',yn],['kitchen','Mətbəx','select',yn],['heating','İsitmə sistemi','select',yn]],
 trailer:[['axles','Oxların sayı','number'],['length','Uzunluq (m)','number'],['width','En (m)','number'],['weight','Boş çəki (kq)','number'],['brakes','Əyləc sistemi','text']],
 plate:[['vehicle_type','Nəqliyyat vasitəsinin növü','select',['Avtomobil','Motosiklet','Qoşqu']],['transfer','Rəsmiləşdirmə şərtləri','text'],['fees','Rəsmiləşdirmə xərcləri qiymətə daxildir','select',yn]],
 dealer:[['official','Rəsmi distribütor','select',yn],['warranty','Zəmanət şərtləri','text'],['test_drive','Test sürüşü','select',yn],['trade_in','Trade-in mövcuddur','select',yn]],
 service:[['booking','Əvvəlcədən qeydiyyat','select',yn],['warranty','İşə zəmanət şərtləri','text'],['diagnostics','Kompüter diaqnostikası','select',yn],['payment','Ödəniş üsulları','text']],
 usta:[['mobile','Ünvana gəlir','select',yn],['brands','Xidmət göstərilən markalar','text'],['warranty','İşə zəmanət şərtləri','text'],['payment','Ödəniş üsulları','text']],
 leasing:[['early_payment','Erkən ödəniş şərtləri','text'],['approval','Müraciətə baxılma müddəti','text'],['security','Təminat tələbləri','text']],
 insurance:[['territory','Sığortanın ərazi əhatəsi','text'],['assistance','Yolda yardım daxildir','select',yn],['claims','Sığorta hadisəsinin bildiriş qaydası','text']],
 sober_driver:[['vehicles','İdarə edilən nəqliyyat növləri','text'],['payment','Ödəniş üsulları','text'],['cancellation','Ləğv şərtləri','text']]
};
for(const fields of Object.values(catalog)){for(const f of fields){if(f[3])Object.freeze(f[3]);Object.freeze(f);}Object.freeze(fields);}Object.freeze(catalog);
const key=id=>'v429_'+id;
function parse(type,value){
 const text=typeof value==='string'?value:'',index=text.lastIndexOf(marker);
 if(index<0)return {text,answers:{}};
 const lines=text.slice(index+marker.length).split('\n'),answers={},allowed=new Map((catalog[type]||[]).map(f=>[f[1],f]));
 for(const line of lines){const i=line.indexOf(': '),f=allowed.get(line.slice(0,i));if(i<0||!f||Object.hasOwn(answers,f[0]))return {text,answers:{}};const value=line.slice(i+2);if(!valid(f,value))return {text,answers:{}};answers[f[0]]=value;}
 return {text:text.slice(0,index),answers};
}
function valid(f,value){return typeof value==='string'&&value.length>0&&value.length<=180&&!/[\r\n\x00-\x1f]/.test(value)&&(f[2]!=='number'||(/^\d+(?:[.,]\d+)?$/.test(value)&&Number.isFinite(Number(value.replace(',','.')))&&Number(value.replace(',','.'))<=1000000000))&&(f[2]!=='date'||/^\d{4}-\d{2}-\d{2}$/.test(value))&&(f[2]!=='select'||f[3].includes(value));}
function prepare(type,data){
 const result={...data},field=['dealer','service','usta'].includes(type)?'about':'description';
 const previous=parse(type,data[field]);const rows=[];
 for(const f of catalog[type]||[]){const raw=data[key(f[0])];if(raw===undefined)continue;const value=String(raw??'').trim();if(!value)continue;if(!valid(f,value))throw Error(f[1]+': düzgün cavab daxil edin.');rows.push(f[1]+': '+value);}
 // Untouched legacy callers keep the original text. Explicit form answers replace
 // the recognized block; blank fields clear only that block, never free text.
 if((catalog[type]||[]).some(f=>Object.hasOwn(data,key(f[0]))))result[field]=previous.text+(rows.length?marker+rows.join('\n'):'');
 return result;
}
function hydrate(type,item){const field=['dealer','service','usta'].includes(type)?'about':'description',parsed=parse(type,['leasing','insurance','sober_driver'].includes(type)?item?.about:item?.[field]),out={};for(const f of catalog[type]||[])out[key(f[0])]=parsed.answers[f[0]]||'';out[field]=parsed.text;return out;}
function install(){
 const registry=window.AUSTA_V153C?.categories;if(!registry)return;
 for(const [type,fields]of Object.entries(catalog)){const schema=registry[type];if(!schema?.fields)continue;for(const f of fields)if(!schema.fields.some(x=>x[0]===key(f[0]))){const at=schema.fields.findIndex(x=>['price','daily_price','description','about'].includes(x[0]));schema.fields.splice(at<0?schema.fields.length:at,0,[key(f[0]),f[1],f[2],...(f[3]?[Array.from(f[3])]:[])]);}for(const f of schema.fields){if(f[0]==='region_address')f[1]='Şəhər / ünvan';if(f[0]==='description'&&/^Əlavə məlumat/.test(f[1]))f[1]='Təsvir';}}
}
function present(page,item){
 const type=item.category||item.details?.service_category||({sale:'cars',rent:'rent'}[item.listing_type])||item.provider_type||(item.dealer_name?'dealer':''),parsed=parse(type,item.description||item.about||'');
 const rows=(catalog[type]||[]).filter(f=>parsed.answers[f[0]]).map(f=>[f[1],parsed.answers[f[0]]]);
 if(rows.length&&!page.querySelector('[data-v429-specs]')){
  const section=document.createElement('section');section.className='austa-final-info-section';section.dataset.v429Specs='';const grid=document.createElement('div');grid.className='austa-v36-spec-table';
  for(let i=0;i<rows.length;i+=2){const row=document.createElement('div');row.className='austa-v36-spec-row';for(const [label,value]of rows.slice(i,i+2)){const dl=document.createElement('dl');dl.className='austa-v36-spec';const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=value;dl.append(dt,dd);row.append(dl);}grid.append(row);}section.append(grid);const base=page.querySelector('.austa-v36-spec-table')?.closest('section')||page.querySelector('.austa-final-gallery');base?.after(section);
 }
 for(const el of page.querySelectorAll('.austa-final-description-text,.austa-compact-description')){const p=parse(type,el.textContent.trim());if(Object.keys(p.answers).length)el.textContent=p.text;}
 for(const h of page.querySelectorAll('.austa-final-section-title'))if(!h.textContent.trim()||h.textContent.trim()==='Əlavə məlumat')h.remove();
 const title=page.querySelector('.austa-final-title');if(title&&['moto','special','bus','water','caravan','trailer'].includes(type)){const facts=[parsed.answers.engine_cc?parsed.answers.engine_cc+' sm³':'',item.year?item.year+' il':'',item.condition==='new'?'yeni':item.condition==='used'?'işlənmiş':''];for(const v of facts)if(v&&!title.textContent.toLocaleLowerCase('az').includes(v.toLocaleLowerCase('az')))title.textContent+=', '+v;}
}
window.AUSTA_LISTING_ATTRIBUTES=Object.freeze({catalog,parse,prepare,hydrate,install,present});install();
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(install,0),{once:true});
})();
