/* Public, category-specific listing answers. Human-readable storage uses existing
   description/about columns; no private JSON, schema changes or invented values. */
(function(){
'use strict';
const marker='\n\nA-USTA xüsusiyyətləri (v1):\n';
const yn=['Bəli','Xeyr'];
const vehicle=[['engine_cc','Mühərrik həcmi (sm³)','number'],['power','Mühərrik gücü (a.g.)','number'],['fuel','Yanacaq növü','select',['Benzin','Dizel','Elektrik','Hibrid','Qaz']],['gearbox','Sürətlər qutusu','select',['Mexaniki','Avtomat','Variator','Robot']],['drive','Ötürücü','select',['Arxa','Ön','Tam']],['color','Rəng','text'],['seats','Yerlərin sayı','number'],['damage','Vəziyyəti','select',['Vuruğu yoxdur','Vuruğu var','Zədəlidir','Bərpa olunub']],['paint','Rənglənib','select',yn],['market','Hansı bazar üçün yığılıb','text']];
const catalog={
 cars:[['order_type','Satış növü','select',['Hazır avtomobil','Sifarişlə']],['history','Servis tarixçəsi mövcuddur','select',yn],['inspection','Texniki baxışın bitmə tarixi','date'],['owners','Əvvəlki sahiblərin sayı','number']],
 rent:[['min_days','Minimum icarə müddəti (gün)','number'],['min_age','Minimum sürücü yaşı','number'],['daily_limit','Günlük yürüş limiti (km)','number'],['insurance','Sığorta daxildir','select',yn],['delivery','Ünvana çatdırılma','select',yn]],
 moto:[['order_type','Satış növü','select',['Hazır avtomobil','Sifarişlə']],['credit','Kredit mümkündür','select',yn],['barter','Barter mümkündür','select',yn],['vin_present','VIN-kod mövcuddur','select',yn],...vehicle,['cooling','Soyutma sistemi','select',['Hava','Maye','Yağ']],['stroke','Mühərrik tipi','select',['2 takt','4 takt','Elektrik']]],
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
// Explicit seller declarations; never infer insurance or inspection from dates.
for(const type of ['cars','rent','moto','special','bus','water','caravan','trailer']){
 const fields=catalog[type];
 fields.push(['insurance_present','Sığorta mövcuddur','select',yn],['insurance_expires','Sığortanın bitmə tarixi','date'],['inspection_present','Texniki baxış mövcuddur','select',yn]);
 if(!fields.some(f=>f[0]==='inspection'))fields.push(['inspection','Texniki baxışın bitmə tarixi','date']);
 if(!['cars','moto','bus'].includes(type))fields.push(['damage','Vəziyyəti','select',['Vuruğu yoxdur','Vuruğu var','Zədəlidir','Bərpa olunub']]);
}
for(const fields of Object.values(catalog)){for(const f of fields){if(f[3])Object.freeze(f[3]);Object.freeze(f);}Object.freeze(fields);}Object.freeze(catalog);
const key=id=>'v429_'+id;
function parse(type,value){
 const text=typeof value==='string'?value:'',index=text.lastIndexOf(marker);
 if(index<0)return {text,answers:{}};
 const lines=text.slice(index+marker.length).split('\n'),answers={},allowed=new Map((catalog[type]||[]).map(f=>[f[1],f]));
 for(const line of lines){const i=line.indexOf(': '),f=allowed.get(line.slice(0,i));if(i<0||!f||Object.hasOwn(answers,f[0]))return {text,answers:{}};const value=line.slice(i+2);if(!valid(f,value))return {text,answers:{}};answers[f[0]]=value;}
 return {text:text.slice(0,index),answers};
}
function validDate(value){if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const date=new Date(value+'T00:00:00Z');return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value;}
function valid(f,value){return typeof value==='string'&&value.length>0&&value.length<=180&&!/[\r\n\x00-\x1f]/.test(value)&&(f[2]!=='number'||(/^\d+(?:[.,]\d+)?$/.test(value)&&Number.isFinite(Number(value.replace(',','.')))&&Number(value.replace(',','.'))<=1000000000))&&(f[2]!=='date'||validDate(value))&&(f[2]!=='select'||f[3].includes(value));}
function prepare(type,data){
 const result={...data},field=['dealer','service','usta'].includes(type)?'about':'description';
 if(type==='accessories'&&Object.hasOwn(data,'accessory_type'))result.details={...(data.details||{}),accessory_type:String(data.accessory_type||'')};
 const previous=parse(type,data[field]);const rows=[];
 for(const f of catalog[type]||[]){if(['order_type','official','insurance_present','inspection_present','insurance'].includes(f[0]))continue;const raw=data[key(f[0])];if(raw===undefined)continue;const value=String(raw??'').trim();if(!value)continue;if(!valid(f,value))throw Error(f[1]+': düzgün cavab daxil edin.');rows.push(f[1]+': '+value);}
 // Untouched legacy callers keep the original text. Explicit form answers replace
 // the recognized block; blank fields clear only that block, never free text.
 if((catalog[type]||[]).some(f=>Object.hasOwn(data,key(f[0]))))result[field]=previous.text+(rows.length?marker+rows.join('\n'):'');
 return result;
}
function hydrate(type,item){const field=['dealer','service','usta'].includes(type)?'about':'description',parsed=parse(type,['leasing','insurance','sober_driver'].includes(type)?item?.about:item?.[field]),out={};for(const f of catalog[type]||[])out[key(f[0])]=parsed.answers[f[0]]||'';out[field]=parsed.text;if(type==='accessories')out.accessory_type=item?.details?.accessory_type||'';return out;}
function install(){
 const registry=window.AUSTA_V153C?.categories;if(!registry)return;
 const accessories=registry.accessories?.fields;if(accessories&&!accessories.some(f=>f[0]==='accessory_type'))accessories.splice(3,0,['accessory_type','Aksessuar növü','select',['Aksesuarlar','Audio və video texnika','Avtokosmetika və avtokimya','GPS naviqatorlar','Siqnalizasiyalar','Videoqeydiyyatçılar','Şinlər, disklər və təkərlər','Digər']]);
 const moto=registry.moto?.fields.find(f=>f[0]==='moto_type');if(moto)moto[3]=['Motosiklet','Moped','Skuter','Trisikl','Qar motosikleti','Kvadrosikl'];
 for(const [type,fields]of Object.entries(catalog)){const schema=registry[type];if(!schema?.fields)continue;for(const f of fields)if(!['order_type','official','insurance_present','inspection_present','insurance'].includes(f[0])&&!schema.fields.some(x=>x[0]===key(f[0]))){const at=schema.fields.findIndex(x=>['price','daily_price','description','about'].includes(x[0]));schema.fields.splice(at<0?schema.fields.length:at,0,[key(f[0]),f[1],f[2],...(f[3]?[Array.from(f[3])]:[])]);}for(const f of schema.fields){if(f[0]==='region_address')f[1]='Şəhər / ünvan';if(f[0]==='description'&&/^Əlavə məlumat/.test(f[1]))f[1]='Təsvir';}}
}
// Headings use only category-relevant public fields. Model numbers never imply
// engine size; missing values remain absent. The existing car heading is retained.
function heading(type,item={}){
 if(type==='cars'||!Object.hasOwn(catalog,type))return '';
 const d=item.details&&typeof item.details==='object'&&!Array.isArray(item.details)?item.details:{},a=parse(type,item.description||item.about||'').answers;
 const text=value=>typeof value==='string'||typeof value==='number'&&Number.isFinite(value)?String(value).trim():'';
 const short=value=>{const s=text(value);return s.length<=80&&!/^(null|undefined|n\/a|\[object Object\])$/i.test(s)?s:'';};
 const list=value=>{if(typeof value==='string'&&value.startsWith('[')){try{value=JSON.parse(value);}catch{return '';}}return Array.isArray(value)?value.filter(x=>typeof x==='string').map(short).filter(Boolean).join(' / '):short(value);};
 const measure=(value,unit)=>{const s=short(value);return /^\d+(?:[.,]\d+)?$/.test(s)&&Number(s.replace(',','.'))>0?s+' '+unit:'';};
 const year=/^(18|19|20|21)\d{2}$/.test(text(item.year))?text(item.year)+' il':'';
 const state=({new:'yeni',used:'işlənmiş','Yeni':'yeni','İşlənmiş':'işlənmiş'})[item.condition||item.vehicle_condition]||'';
 const model=[short(item.brand),short(item.model)].filter(Boolean).join(' '),title=text(item.title),city=short(item.city)||short(d.city)||short(item.region);
 const cc=measure(a.engine_cc||d.engine_cc,'sm³'),oem=short(d.oem);
 const explicitEngine=value=>{const s=short(value),m=s.match(/^(\d+(?:[.,]\d+)?)\s*(sm3|sm³|cm3|cm³|cc|L)$/i);return m&&Number(m[1].replace(',','.'))>0?m[1]+(m[2].toLowerCase()==='l'?' L':' sm³'):'';};
 const engine=cc||explicitEngine(d.engine)||explicitEngine(item.engine);
 const rental=({daily:'günlük icarə',hourly:'saatlıq icarə',weekly:'həftəlik icarə',monthly:'aylıq icarə','Günlük':'günlük icarə','Saatlıq':'saatlıq icarə','Həftəlik':'həftəlik icarə','Aylıq':'aylıq icarə'})[item.rental_type]||short(item.rental_type);
 let parts=[];
 switch(type){
  case 'moto':parts=[model||title||short(d.moto_type),engine,year,state];break;
  case 'rent':parts=[model||title,measure(item.engine_volume,'L')||engine,year,rental];break;
  case 'parts':parts=[short(d.part_name)||title,model,oem?'OEM '+oem:'',state];break;
  case 'accessories':parts=[short(d.accessory_name)||title,model,state];break;
  case 'special':parts=[model||title||short(d.special_type),short(d.special_type),year,measure(d.work_hours,'saat'),state];break;
  case 'bus':parts=[model||title,engine,year,measure(d.capacity||a.seats,'yer'),state];break;
  case 'water':parts=[model||title||short(d.water_type),short(d.water_type),measure(a.length,'m')||(/\bm$/.test(short(d.length))?short(d.length):''),year,state];break;
  case 'caravan':parts=[model||title||short(d.caravan_type),short(d.caravan_type),year,measure(d.beds,'yataq'),state];break;
  case 'trailer':parts=[model||title||short(d.trailer_type),short(d.trailer_type),short(d.load_capacity)?(/[a-zA-Zəğıöüçş]/i.test(short(d.load_capacity))?short(d.load_capacity):'Yük tutumu '+short(d.load_capacity)):'',year,state];break;
  case 'plate':parts=[short(d.plate_number)||title,short(d.plate_series),short(a.vehicle_type),short(d.document_status)];break;
  case 'dealer':parts=[text(item.dealer_name)||title||short(d.company_name),city,({new:'yeni avtomobillər',used:'işlənmiş avtomobillər',both:'yeni və işlənmiş avtomobillər'})[item.vehicle_condition||d.vehicle_condition]||short(item.vehicle_condition)||short(d.vehicle_condition)];break;
  case 'service':parts=[title||text(item.name)||short(d.company_name),short(item.specialty),city];break;
  case 'usta':parts=[text(item.name)||title,short(item.specialty),city];break;
  case 'leasing':parts=[short(d.company_name)||text(item.name)||title,'Lizinq',list(d.vehicle_categories),city];break;
  case 'insurance':parts=[short(d.company_name)||text(item.name)||title,list(d.insurance_types)||'Avtomobil sığortası',city];break;
  case 'sober_driver':parts=[short(d.company_name)||text(item.name)||title,'Ayıq sürücü',short(d.service_area)||city,[true,'true','Bəli','yes'].includes(d.service_24_7)?'24/7':''];break;
 }
 if(!parts[0])return '';
 const fold=value=>value.toLocaleLowerCase('az').replace(/[^\p{L}\p{N}³]+/gu,' ').trim();
 const result=[];for(const part of parts.map(text).filter(Boolean)){const value=fold(part);if(value&&!(' '+fold(result.join(' '))+' ').includes(' '+value+' '))result.push(part);}
 return result.join(', ');
}

function present(page,item){
 const type=item.category||item.details?.service_category||({sale:'cars',rent:'rent'}[item.listing_type])||item.provider_type||(item.dealer_name?'dealer':''),parsed=parse(type,item.description||item.about||'');
 const rows=(catalog[type]||[]).filter(f=>!['order_type','official','insurance_present','inspection_present','insurance'].includes(f[0])&&parsed.answers[f[0]]).map(f=>[f[1],parsed.answers[f[0]]]);
 if(rows.length&&!page.querySelector('[data-v429-specs]')){
  const section=document.createElement('section');section.className='austa-final-info-section';section.dataset.v429Specs='';const grid=document.createElement('div');grid.className='austa-v36-spec-table';
  for(let i=0;i<rows.length;i+=2){const row=document.createElement('div');row.className='austa-v36-spec-row';for(const [label,value]of rows.slice(i,i+2)){const dl=document.createElement('dl');dl.className='austa-v36-spec';const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=value;dl.append(dt,dd);row.append(dl);}grid.append(row);}section.append(grid);const base=page.querySelector('.austa-v36-spec-table')?.closest('section')||page.querySelector('.austa-final-gallery');base?.after(section);
 }
 for(const el of page.querySelectorAll('.austa-final-description-text,.austa-compact-description')){const p=parse(type,el.textContent.trim());if(Object.keys(p.answers).length)el.textContent=p.text;}
 for(const h of page.querySelectorAll('.austa-final-section-title'))if(!h.textContent.trim()||h.textContent.trim()==='Əlavə məlumat')h.remove();
 const title=page.querySelector('.austa-final-title'),value=heading(type,item);if(title&&value){title.textContent=value;page.dataset.v429Title='1';}
}
window.AUSTA_LISTING_ATTRIBUTES=Object.freeze({catalog,parse,prepare,hydrate,install,present,heading});install();
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(install,0),{once:true});
})();
