import type { SupabaseClient } from '@supabase/supabase-js';
import { getCurrencySnapshot, type CurrencyCode } from './currency';

export type CategoryKey = 'cars' | 'dealer' | 'service' | 'rent' | 'parts' | 'accessories' | 'moto' | 'special' | 'bus' | 'trailer' | 'water' | 'caravan' | 'plate' | 'usta' | 'insurance' | 'sober_driver' | 'leasing';
export type ListingSource = 'vehicle' | 'marketplace' | 'service_provider' | 'auto_dealer';
export type Category = { key: CategoryKey; title: string; icon: string; source: ListingSource; table: string; mediaTable: string; bucket: string; status: string; sourceValue?: string };
export type Listing = Record<string, any> & { id: string; _category: CategoryKey; _source: ListingSource; _media?: Media[] };
export type Media = { id: string; listing_id?: string; media_type: 'image' | 'video'; storage_path: string; poster_path?: string | null; sort_order: number; is_cover: boolean; created_at?: string; url?: string; poster_url?: string };
export type CategoryFilter = { key: string; label: string; column: string; kind?: 'text' | 'number'; operator?: 'gte' | 'lte' };

// Mirrors the canonical web V157 promotion catalog. Mobile displays these
// tariffs only; client values never activate a promotion or authorize payment.
export const PROMOTION_CATALOG = {
  boost: { name: 'İrəli çək', icon: '↑', badge: 'Sürətli görünürlük', description: 'Elanınızı müəyyən intervallarla siyahıda yenidən yuxarı qaldırın.', plans: [
    { code: 'boost_3', label: '3 dəfə', detail: '8 saat intervalı ilə', price: 0.99 },
    { code: 'boost_9', label: '9 dəfə', detail: '8 saat intervalı ilə', price: 1.49, popular: true },
    { code: 'boost_15', label: '15 dəfə', detail: '8 saat intervalı ilə', price: 1.99 },
    { code: 'boost_30', label: '30 dəfə', detail: '8 saat intervalı ilə', price: 2.99 },
  ] },
  vip: { name: 'VIP', icon: '★', badge: 'Daha çox diqqət', description: 'Elanınıza VIP görünüş verin və daha çox istifadəçinin diqqətini cəlb edin.', plans: [
    { code: 'vip_1d', label: '1 gün', detail: 'VIP görünürlük', price: 1.49 },
    { code: 'vip_5d', label: '5 gün', detail: 'VIP görünürlük', price: 3.99, popular: true },
    { code: 'vip_15d', label: '15 gün', detail: 'VIP görünürlük', price: 7.99 },
    { code: 'vip_30d', label: '30 gün', detail: 'VIP görünürlük', price: 12.99 },
  ] },
  premium: { name: 'Premium', icon: '◆', badge: 'Maksimum görünürlük', description: 'VIP üstünlükləri və əlavə önə çıxarma imkanları ilə maksimum görünürlük.', plans: [
    { code: 'premium_1d', label: '1 gün', detail: 'Premium görünürlük', price: 2.49 },
    { code: 'premium_5d', label: '5 gün', detail: 'Premium görünürlük', price: 6.99 },
    { code: 'premium_15d', label: '15 gün', detail: 'Premium görünürlük', price: 14.99, popular: true },
    { code: 'premium_30d', label: '30 gün', detail: 'Premium görünürlük', price: 24.99 },
  ] },
} as const;
export type PromotionType = keyof typeof PROMOTION_CATALOG;

// Only columns exposed by the public listing DTOs and the documented JSON details
// are used. JSON detail fields are text searched so no unsafe numeric casts occur.
const f=(key:string,label:string,column=key,kind:'text'|'number'='text'):CategoryFilter=>({key,label,column,kind});
export const CATEGORY_FILTERS:Record<CategoryKey,CategoryFilter[]>={
  cars:[f('brand','Marka'),f('model','Model'),f('year','İl','year','number'),f('price','Qiymət min.','price','number'),{...f('price_max','Qiymət maks.','price','number'),operator:'lte'},f('mileage','Yürüş min.','mileage','number')],
  dealer:[f('dealer_name','Avtosalon'),f('brands','Marka','brands'),f('region','Şəhər')],
  service:[f('specialty','Xidmət növü','specialty'),f('region','Şəhər'),f('services','Xidmət')],
  rent:[f('brand','Marka'),f('model','Model'),f('daily_price','Günlük qiymət min.','daily_price','number'),{...f('daily_price_max','Günlük qiymət maks.','daily_price','number'),operator:'lte'},f('rental_type','İcarə müddəti','details->>rental_type'),f('region','Şəhər')],
  parts:[f('catalog_scope','Məhsul bölməsi'),f('accessory_type','Aksessuar növü','details->>accessory_type'),f('part_category','Hissə kateqoriyası','details->>part_category'),f('title','Hissə növü','title'),f('brand','Marka'),f('model','Model'),f('price','Qiymət min.','price','number'),f('oem','OEM / kod','details->>oem')],
  accessories:[f('title','Aksessuar növü','title'),f('brand','Marka'),f('model','Model'),f('price','Qiymət min.','price','number')],
  moto:[f('moto_type','Nəqliyyat növü','details->>moto_type'),f('brand','Marka'),f('model','Model'),f('year','İl','year','number'),f('price','Qiymət min.','price','number')],
  special:[f('special_type','Texnika növü','details->>special_type'),f('brand','Marka'),f('model','Model'),f('year','İl','year','number'),f('price','Qiymət min.','price','number')],
  bus:[f('brand','Marka'),f('model','Model'),f('year','İl','year','number'),f('sale_rent','Satış / icarə','details->>sale_rent'),f('price','Qiymət min.','price','number')],
  trailer:[f('trailer_type','Qoşqu növü','details->>trailer_type'),f('brand','Marka'),f('model','Model'),f('price','Qiymət min.','price','number'),f('region','Şəhər')],
  water:[f('water_type','Su nəqliyyatı növü','details->>water_type'),f('brand','Marka'),f('model','Model'),f('year','İl','year','number'),f('price','Qiymət min.','price','number')],
  caravan:[f('caravan_type','Karavan növü','details->>caravan_type'),f('brand','Marka'),f('model','Model'),f('year','İl','year','number'),f('price','Qiymət min.','price','number')],
  plate:[f('plate_number','Nömrə','details->>plate_number'),f('plate_series','Seriya','details->>plate_series'),f('price','Qiymət min.','price','number'),f('region','Şəhər')],
  usta:[f('specialty','İxtisas','specialty'),f('region','Xidmət ərazisi','region'),f('services','Xidmət','services')],
  insurance:[f('company_name','Şirkət','details->>company_name'),f('city','Şəhər','details->>city'),f('insurance_types','Sığorta növü','details->>insurance_types')],
  sober_driver:[f('city','Şəhər','details->>city'),f('service_area','Xidmət ərazisi','details->>service_area'),f('service_24_7','24/7 xidmət','details->>service_24_7')],
  leasing:[f('company_name','Şirkət','details->>company_name'),f('city','Şəhər','details->>city'),f('vehicle_condition','Avtomobil vəziyyəti','details->>vehicle_condition'),f('customer_types','Müştəri növü','details->>customer_types')],
};

export function categoryFilterValues(key:CategoryKey,values:Record<string,string>):Record<string,string>{
  const allowed=new Set((CATEGORY_FILTERS[key]||[]).flatMap(item=>[item.key,`${item.key}_min`,`${item.key}_max`]));
  return Object.fromEntries(Object.entries(values).filter(([name,value])=>allowed.has(name)&&String(value).trim()!==''));
}
export function categoryFilterError(key:CategoryKey,values:Record<string,string>):string|null{
  for(const field of CATEGORY_FILTERS[key]||[]){const raw=String(values[field.key]||'').trim();if(!raw)continue;if(field.kind==='number'&&(!Number.isFinite(Number(raw))||Number(raw)<0))return `${field.label}: sıfır və ya müsbət rəqəm daxil edin.`;}
  for(const [minKey,maxKey,label] of [['price','price_max','Qiymət'],['daily_price','daily_price_max','Günlük qiymət']] as const){const min=values[minKey],max=values[maxKey];if(min&&max&&Number(min)>Number(max))return `${label}: minimum maksimumdan böyük ola bilməz.`;}
  return null;
}

export const CATEGORIES: Category[] = [
  {key:'cars',title:'Avtomobillər',icon:'truck',source:'vehicle',table:'vehicle_listings',mediaTable:'listing_media',bucket:'listing-media',status:'active',sourceValue:'sale'},
  {key:'dealer',title:'Avtosalonlar',icon:'home',source:'auto_dealer',table:'auto_dealer_listings',mediaTable:'auto_dealer_media',bucket:'auto-dealer-media',status:'active'},
  {key:'service',title:'Avtoservislər',icon:'tool',source:'service_provider',table:'public_service_provider_listings',mediaTable:'service_provider_media',bucket:'provider-media',status:'active',sourceValue:'service'},
  {key:'rent',title:'Rent a Car',icon:'key',source:'vehicle',table:'vehicle_listings',mediaTable:'listing_media',bucket:'listing-media',status:'active',sourceValue:'rent'},
  ...(['parts','accessories','moto','special','bus','trailer','water','caravan','plate'] as const).map((key)=>({key,title:({parts:'Ehtiyat hissələri',accessories:'Aksesuarlar',moto:'Moto / Skuter',special:'Xüsusi texnika',bus:'Avtobuslar',trailer:'Qoşqular',water:'Su nəqliyyatı',caravan:'Karavanlar',plate:'Dövlət nömrələri'} as const)[key],icon:'tag',source:'marketplace' as const,table:'marketplace_listings',mediaTable:'marketplace_listing_media',bucket:'marketplace-media',status:'active',sourceValue:key})),
  {key:'usta',title:'Ustalar',icon:'tool',source:'service_provider',table:'public_service_provider_listings',mediaTable:'service_provider_media',bucket:'provider-media',status:'active',sourceValue:'usta'},
  ...(['insurance','sober_driver','leasing'] as const).map((key)=>({key,title:({insurance:'Sığorta şirkətləri',sober_driver:'Ayıq sürücü',leasing:'Lizinq şirkətləri'} as const)[key],icon:'briefcase',source:'service_provider' as const,table:'public_service_provider_listings',mediaTable:'service_provider_media',bucket:'provider-media',status:'active',sourceValue:key})),
];

export const FAVORITE_SOURCE: Record<ListingSource,string> = {vehicle:'vehicle',marketplace:'marketplace',service_provider:'service_provider',auto_dealer:'auto_dealer'};
const FAVORITE_FK: Record<ListingSource,string> = {vehicle:'vehicle_listing_id',marketplace:'marketplace_listing_id',service_provider:'service_provider_listing_id',auto_dealer:'auto_dealer_listing_id'};
const now = () => Date.now();
export function promotionRank(row: Listing): number {
  const current=now(), starts=Date.parse(String(row.promotion_started_at||'')), ends=Date.parse(String(row.promotion_until||''));
  if (!Number.isFinite(starts) || !Number.isFinite(ends) || starts>current || ends<=current) return 0;
  return row.promotion_type === 'premium' ? 3 : row.promotion_type === 'vip' ? 2 : row.promotion_type === 'top' || row.last_boosted_at ? 1 : 0;
}
export function sortListings(rows: Listing[]): Listing[] {
  const timestamp=(value:unknown)=>{const result=Date.parse(String(value||''));return Number.isFinite(result)?result:0;};
  return [...rows].sort((a,b) => {
    if(Number.isFinite(a.__feed_sort_bucket)&&Number.isFinite(b.__feed_sort_bucket)){
      return a.__feed_sort_bucket-b.__feed_sort_bucket || timestamp(b.__feed_sort_at)-timestamp(a.__feed_sort_at) || String(a._source).localeCompare(String(b._source)) || String(b.id).localeCompare(String(a.id));
    }
    return promotionRank(b)-promotionRank(a) || timestamp(b.last_boosted_at||b.created_at)-timestamp(a.last_boosted_at||a.created_at) || String(b.id).localeCompare(String(a.id));
  });
}

export function categoryConfig(key: string): Category | undefined { return CATEGORIES.find(item => item.key === key); }
export function detailSource(category: CategoryKey): ListingSource { return categoryConfig(category)!.source; }

type PublicFeedCursor={sort_bucket:number;sort_at:string;source:ListingSource;id:string};
export type PublicFeedPage={items:Listing[];nextCursor:PublicFeedCursor|null;hasMore:boolean};
type PublicSellerIdentity={id:string;business_type:string;status:string;verification_status:string;official_status:string};
// Only the five public business badge fields are cached. Session changes
// retire both entries and in-flight reads; no listing, phone, VIN or signed URL
// enters this cache. Weak keys release unused Supabase clients.
type IdentityEntry={value:PublicSellerIdentity|null;expires:number};
type FeedResult={data:unknown;error:unknown};
type IdentityState={cache:Map<string,IdentityEntry>;pending:Map<string,Promise<void>>;feedPending:Map<string,Promise<FeedResult>>;feedActive:number;feedQueue:Array<()=>void>;generation:number};
const sellerIdentityCaches=new WeakMap<SupabaseClient,IdentityState>();
function identityState(client:SupabaseClient):IdentityState{
  let state=sellerIdentityCaches.get(client);if(state)return state;
  state={cache:new Map(),pending:new Map(),feedPending:new Map(),feedActive:0,feedQueue:[],generation:0};sellerIdentityCaches.set(client,state);
  const current=state;
  let authUser:string|null|undefined;
  client.auth?.onAuthStateChange?.((event,session)=>{
    const next=session?.user?.id||null;
    if((authUser!==undefined&&authUser!==next)||(event!=='INITIAL_SESSION'&&event!=='TOKEN_REFRESHED')){
      current.generation++;current.cache.clear();current.pending.clear();current.feedPending.clear();
      // Queued reads from the previous session must never be dispatched.
      for(const reject of current.feedQueue.splice(0))reject();
    }
    authUser=next;
  });
  return state;
}
// Four distinct public feed requests per client; old-session active reads
// keep their slots until settled. A queued read is never retained indefinitely.
function runFeedRead(state:IdentityState,generation:number,work:()=>PromiseLike<FeedResult>):Promise<FeedResult>{
  return new Promise((resolve,reject)=>{
    const busy=()=>new Error('Elan xidməti məşğuldur. Yenidən cəhd edin.');
    const session=()=>new Error('Sessiya dəyişdi. Yenidən cəhd edin.');
    const start=()=>{
      if(generation!==state.generation){reject(session());return;}
      state.feedActive++;
      Promise.resolve().then(()=>{if(generation!==state.generation)throw session();return work();})
        .then(resolve,reject).finally(()=>{state.feedActive--;state.feedQueue.shift()?.();});
    };
    if(state.feedActive<4){start();return;}
    if(state.feedQueue.length>=28){reject(busy());return;}
    const deadline=Date.now()+3000;
    const queued=()=>{
      clearTimeout(timer);
      if(generation!==state.generation){reject(session());return;}
      if(Date.now()>=deadline){reject(busy());state.feedQueue.shift()?.();return;}
      start();
    };
    const timer=setTimeout(()=>{const index=state.feedQueue.indexOf(queued);if(index>=0){state.feedQueue.splice(index,1);reject(busy());}},3000);
    state.feedQueue.push(queued);
  });
}
function readIdentity(state:IdentityState,id:string):IdentityEntry|undefined{
  const entry=state.cache.get(id);
  if(!entry||entry.expires<=Date.now()){state.cache.delete(id);return;}
  state.cache.delete(id);state.cache.set(id,entry);return entry;
}
function rememberIdentity(state:IdentityState,id:string,value:PublicSellerIdentity|null,ttl:number){
  state.cache.delete(id);state.cache.set(id,{value,expires:Date.now()+ttl});
  while(state.cache.size>1000)state.cache.delete(state.cache.keys().next().value!);
}
async function attachPublicSellerIdentity(client:SupabaseClient,items:Listing[]):Promise<Listing[]>{
  const state=identityState(client),generation=state.generation;
  const ids=[...new Set(items.map(row=>typeof row.seller_profile_id==='string'&&row.seller_profile_id.length<=128?row.seller_profile_id:'').filter(Boolean))];
  const missing:string[]=[],wait=new Set<Promise<void>>();
  for(const id of ids){if(readIdentity(state,id))continue;const pending=state.pending.get(id);if(pending)wait.add(pending);else if(state.pending.size+missing.length<1000)missing.push(id);}
  for(let i=0;i<missing.length;i+=100){
    const batch=missing.slice(i,i+100);
    const request=Promise.resolve().then(async()=>{
      if(generation!==state.generation)return;
      const {data,error}=await client.from('seller_profiles').select('id,business_type,status,verification_status,official_status').in('id',batch);
      if(error)throw error;
      if(generation!==state.generation)return;
      const accepted=new Map<string,PublicSellerIdentity>();
      if(!Array.isArray(data))throw new Error('Satıcı məlumatının formatı düzgün deyil.');
      for(const row of data){
        if(batch.includes(row?.id)&&row.status==='active'&&row.verification_status==='verified'&&['dealer','store','service','usta'].includes(row.business_type))
          accepted.set(row.id,Object.freeze({id:row.id,business_type:row.business_type,status:row.status,verification_status:row.verification_status,official_status:typeof row.official_status==='string'?row.official_status:''}));
      }
      for(const id of batch)rememberIdentity(state,id,accepted.get(id)||null,30_000);
    }).catch(()=>{if(generation===state.generation)for(const id of batch)rememberIdentity(state,id,null,5_000);})
      .finally(()=>{for(const id of batch)if(state.pending.get(id)===request)state.pending.delete(id);});
    for(const id of batch)state.pending.set(id,request);
    wait.add(request);
  }
  await Promise.all(wait);
  return generation===state.generation?cachedPublicSellerIdentity(items,client):items.map(row=>({...row,_seller_identity:null}));
}
export function hydratePublicSellerIdentities(client:SupabaseClient,items:Listing[]):Promise<Listing[]>{return attachPublicSellerIdentity(client,items);}
function cachedPublicSellerIdentity(items:Listing[],client:SupabaseClient):Listing[]{
  const state=identityState(client);
  return items.map(row=>({...row,_seller_identity:row.seller_profile_id?readIdentity(state,row.seller_profile_id)?.value||null:null}));
}
// Bound independent reads, preserving the order of incoming items.
async function mapBounded<T,U>(items:T[],limit:number,work:(item:T)=>Promise<U>):Promise<U[]>{
  const results:U[]=new Array(items.length);let next=0,failed=false;let failure:unknown;
  await Promise.all(Array.from({length:Math.min(limit,items.length)},async()=>{
    while(!failed&&next<items.length){const index=next++;try{results[index]=await work(items[index]);}catch(error){if(!failed){failed=true;failure=error;}}}
  }));
  if(failed)throw failure;
  return results;
}
function feedPayload(row:Record<string,any>,category?:CategoryKey):Listing{
  const source=row.source as ListingSource,categoryKey=(category||row.category) as CategoryKey;
  return {...row.payload,id:row.id,status:row.status,published_at:row.published_at,expires_at:row.expires_at,promotion_type:row.promotion_type,promotion_started_at:row.promotion_started_at,promotion_until:row.promotion_until,last_boosted_at:row.last_boosted_at,_category:categoryKey,_source:source,__feed_sort_bucket:row.sort_bucket,__feed_sort_at:row.sort_at} as Listing;
}
const SOURCE_TABLE:Record<ListingSource,string>={vehicle:'vehicle_listings',marketplace:'marketplace_listings',service_provider:'service_provider_listings',auto_dealer:'auto_dealer_listings'};
/**
 * Authenticated owner reads intentionally use column-level grants, not table
 * SELECT. Keep these projections aligned with TEST grants and the provider
 * public view; lifecycle-owned first_published_at is not client-readable.
 */
export const OWNER_LISTING_SELECT:Record<ListingSource,string>={
  vehicle:'id,owner_id,listing_type,status,brand,model,year,mileage,body_type,fuel_type,transmission,engine,color,price,daily_price,deposit,region,district,address,latitude,longitude,description,phone,has_video,created_at,updated_at,published_at,promotion_type,promotion_started_at,promotion_until,last_boosted_at,engine_volume,horsepower,drivetrain,vehicle_condition,seats,damage_condition,market,barter_available,credit_available,seller_profile_id,vin_public,rental_type,contact_name,details,currency,expires_at',
  marketplace:'id,owner_id,category,status,title,description,price,currency,brand,model,year,condition,region,district,address,phone,latitude,longitude,promotion_type,promotion_started_at,promotion_until,last_boosted_at,has_video,created_at,updated_at,published_at,details,seller_profile_id,expires_at',
  service_provider:'id,owner_id,provider_type,status,title,name,phone,message_contact,specialty,services,about,experience,working_hours,region,district,address,latitude,longitude,rating,reviews_count,promotion_type,promotion_started_at,promotion_until,last_boosted_at,created_at,updated_at,published_at,details,seller_profile_id',
  auto_dealer:'id,owner_id,status,dealer_name,contact_name,phone,message_contact,region,district,address,latitude,longitude,working_hours,brands,vehicle_condition,credit_available,leasing_available,barter_available,delivery_available,about,details,promotion_type,promotion_started_at,promotion_until,last_boosted_at,created_at,updated_at,published_at,seller_profile_id,expires_at',
};
async function readPublicListing(client:SupabaseClient,category:Category,id:string):Promise<Listing|null>{
  const {data,error}=await client.from('austa_public_listing_feed').select('*').eq('source',category.source).eq('category',category.key).eq('id',id).maybeSingle();
  if(error)throw error;
  return data?feedPayload(data,category.key):null;
}
function normalizedFilterValue(field:CategoryFilter,value:string):string{
  const raw=String(value||'').trim();return field.kind==='number'&&Number.isFinite(Number(raw))?String(Number(raw)):raw;
}
type PriceRangeOptions={filters?:Record<string,string>;displayCurrency?:CurrencyCode;minPrice?:string;maxPrice?:string};
function priceBounds(category:Category,options:PriceRangeOptions):Record<string,{min?:number;max?:number}>{
  const fields=CATEGORY_FILTERS[category.key]||[];
  const daily=fields.some(field=>field.key==='daily_price');
  const rawMin=options.minPrice||options.filters?.[daily?'daily_price':'price']||'';
  const rawMax=options.maxPrice||options.filters?.[daily?'daily_price_max':'price_max']||'';
  if(!rawMin&&!rawMax)return {};
  const snapshot=getCurrencySnapshot(),display=options.displayCurrency||snapshot.currency,rates=snapshot.rates;
  if(!rates)throw new Error('Qiymət filtrini seçilmiş valyutada tətbiq etmək üçün Mərkəzi Bankın məzənnəsini yeniləyin.');
  const displayRate=rates.aznPerUnit[display];if(!(displayRate>0))return {};
  const result:Record<string,{min?:number;max?:number}>={};
  for(const currency of ['AZN','USD','EUR'] as const){const sourceRate=rates.aznPerUnit[currency];if(!(sourceRate>0))continue;result[currency]={...(rawMin?{min:Number(rawMin)*displayRate/sourceRate}:{}),...(rawMax?{max:Number(rawMax)*displayRate/sourceRate}:{})};}
  return result;
}

/** Shared RLS-protected server feed. Keyset cursors keep page order identical across clients. */
export async function listPublicFeedPage(client:SupabaseClient,category:CategoryKey|null,options:{cursor?:PublicFeedCursor|null;pageSize?:number;search?:string;filters?:Record<string,string>;displayCurrency?:CurrencyCode;minPrice?:string;maxPrice?:string;promotionsOnly?:boolean}={}):Promise<PublicFeedPage>{
  const config=category?categoryConfig(category):undefined;if(category&&!config)throw new Error('Kateqoriya tapılmadı.');
  const filters=category?categoryFilterValues(category,options.filters||{}):{};
  const priceFilters=['price','price_max','daily_price','daily_price_max'];
  const serverFilters=Object.fromEntries(Object.entries(filters).filter(([key])=>!priceFilters.includes(key)).map(([key,value])=>{const field=(CATEGORY_FILTERS[category!]||[]).find(item=>item.key===key);return [key,field?normalizedFilterValue(field,value):String(value).trim()];}).filter(([,value])=>String(value).trim()!==''));
  const cursor=options.cursor||null,pageSize=Math.max(1,Math.min(100,Math.trunc(options.pageSize||40)));
  const rpcArgs={
    p_category:category,p_after_bucket:cursor?.sort_bucket??null,p_after_at:cursor?.sort_at??null,p_after_source:cursor?.source??null,p_after_id:cursor?.id??null,
    p_page_size:pageSize,p_search:options.search||null,p_filters:serverFilters,p_price_field:category==='rent'?'daily_price':'price',p_price_bounds:category?priceBounds(config!,options):{},p_promotions_only:Boolean(options.promotionsOnly)
  };
  // Coalesce only simultaneous identical public reads, never keep settled DTOs.
  // Canonical keys include every filter, currency bound, cursor and RPC.
  const state=identityState(client),generation=state.generation;
  const rpc=category==='dealer'?'austa_public_dealer_listing_page':category==='parts'?'austa_public_parts_listing_page':'austa_public_listing_page';
  const key=rpc+'|'+JSON.stringify(rpcArgs,(_key,value)=>value&&typeof value==='object'&&!Array.isArray(value)?Object.fromEntries(Object.entries(value).sort(([a],[b])=>a.localeCompare(b))):value);
  let request=state.feedPending.get(key);
  if(!request){
    if(state.feedPending.size>=32)throw new Error('Elan xidməti məşğuldur. Yenidən cəhd edin.');
    request=runFeedRead(state,generation,()=>client.rpc(rpc,rpcArgs)).finally(()=>{if(state.feedPending.get(key)===request)state.feedPending.delete(key);});
    state.feedPending.set(key,request);
  }
  const {data,error}=await request;
  if(generation!==state.generation)throw new Error('Sessiya dəyişdi. Yenidən cəhd edin.');
  if(error)throw error;
  const raw=Array.isArray(data)?JSON.parse(JSON.stringify(data)) as Record<string,any>[]:[];
  const hasMore=raw.length>pageSize,items=cachedPublicSellerIdentity(raw.slice(0,pageSize).map(row=>feedPayload(row,category==='dealer'||category==='parts'?undefined:category||undefined)),client);
  const last=raw.slice(0,pageSize).at(-1);
  return {items,nextCursor:hasMore&&last?{sort_bucket:last.sort_bucket,sort_at:last.sort_at,source:last.source,id:last.id}:null,hasMore};
}

export async function listHome(client: SupabaseClient, search = '', promotionsOnly = false): Promise<Listing[]> {
  return (await listPublicFeedPage(client,null,{pageSize:100,search,promotionsOnly})).items;
}

// The cursor must retain PostgreSQL microseconds and the UUID tie-breaker.
function videoAfter(row:Record<string,any>):string{
  const t=row?.created_at,id=row?.id;
  if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/.test(t)||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id))throw new Error('Invalid video cursor');
  return `created_at.lt.${t},and(created_at.eq.${t},id.lt.${id})`;
}

/** Public video feed, sourced only from active listings and their already-published video media. */
export async function listHomeVideos(client: SupabaseClient, limit=24): Promise<Listing[]> {
  // The public video feed is intentionally limited at query-source level to
  // cars/rent and dealer listings. Other category videos remain attached to
  // their own listing details and are never deleted or moved.
  const sources=[
    {source:'vehicle' as const,mediaTable:'listing_media',table:'vehicle_listings',bucket:'listing-media'},
    {source:'auto_dealer' as const,mediaTable:'auto_dealer_media',table:'auto_dealer_listings',bucket:'auto-dealer-media'},
  ];
  const perSourceTarget=Math.max(4,Math.ceil(limit/sources.length));
  const result=await Promise.all(sources.map(async source=>{
    const found=new Map<string,Listing>();
    let cursor:string|null=null;
    // Page media before filtering parent listings so old public videos are not
    // hidden behind recent uploads that belong to drafts or inactive listings.
    for(let page=0;page<16&&found.size<perSourceTarget;page++){
      let query=client.from(source.mediaTable).select('id,listing_id,storage_path,poster_path,media_type,sort_order,is_cover,created_at').eq('media_type','video').order('created_at',{ascending:false}).order('id',{ascending:false}).limit(80);
      if(cursor)query=query.or(cursor);
      const mediaResult=await query;
      if(mediaResult.error)throw mediaResult.error;
      const raw=mediaResult.data||[];
      if(!raw.length)break;
      const next=raw.length===80?videoAfter(raw[raw.length-1]):null;
      if(next&&next===cursor)throw new Error('Video cursor did not advance');
      cursor=next;
      const media=raw.filter((row:Record<string,any>)=>typeof row.listing_id==='string'&&typeof row.storage_path==='string');
      if(!media.length){if(!cursor)break;continue;}
      const parentResult=await client.from('austa_public_listing_feed').select('*').eq('source',source.source).in('id',[...new Set(media.map((row:Record<string,any>)=>row.listing_id))]);
      if(parentResult.error)throw parentResult.error;
      const parents=new Map((parentResult.data||[]).map((raw:Record<string,any>)=>[String(raw.id),feedPayload(raw)]));
      const grouped=new Map<string,Media[]>();
      // Sign only media whose parent is in the public feed; a batch replaces
      // one request per clip plus another per poster, including on the home screen.
      const signedMedia=await signListingMedia(client,source,media.filter((row:Record<string,any>)=>parents.has(String(row.listing_id))));
      for(const row of signedMedia){const list=grouped.get(String(row.listing_id))||[];list.push(row);grouped.set(String(row.listing_id),list);}
      for(const row of parents.values()){
        const videos=grouped.get(String(row.id));if(!videos?.length)continue;
        videos.sort((a,b)=>(Number(a.sort_order)||0)-(Number(b.sort_order)||0)||(Date.parse(String(a.created_at||''))||0)-(Date.parse(String(b.created_at||''))||0)||String(a.id).localeCompare(String(b.id)));
        let key:CategoryKey;
        if(source.source==='vehicle')key=row.listing_type==='rent'?'rent':'cars';
        else key='dealer';
        if(categoryConfig(key))found.set(String(row.id),{...row,_category:key,_source:source.source,_media:videos} as Listing);
      }
      if(!cursor)break;
    }
    return [...found.values()];
  }));
  return sortHomeVideos(result.flat()).slice(0,limit);
}

/** Keep the carousel and full-screen viewer on a stable shared video order. */
export function sortHomeVideos(rows:Listing[]):Listing[]{
  return [...rows].sort((a,b)=>{
    const aTime=Math.max(...(a._media||[]).map(media=>Date.parse(String(media.created_at||''))||0));
    const bTime=Math.max(...(b._media||[]).map(media=>Date.parse(String(media.created_at||''))||0));
    return bTime-aTime||`${a._source}:${a.id}`.localeCompare(`${b._source}:${b.id}`);
  });
}

/** Resolve by stable listing identity; a route index is accepted only when it matches that identity. */
export function resolveHomeVideoIndex(rows:Listing[],listingId:string,source?:string,requestedIndex?:string):number{
  const resolved=rows.findIndex(row=>row.id===listingId&&(!source||row._source===source));
  const index=Number(requestedIndex);
  if(Number.isInteger(index)&&index>=0&&rows[index]?.id===listingId&&(!source||rows[index]?._source===source))return index;
  return resolved;
}

export function currencyPriceOr(field:string,min:string|number|undefined,max:string|number|undefined,display:CurrencyCode,rates:ReturnType<typeof getCurrencySnapshot>['rates']) {
  if(min==null&&max==null)return '';
  if(!rates)throw new Error('Qiymət filtrini seçilmiş valyutada tətbiq etmək üçün Mərkəzi Bankın məzənnəsini yeniləyin.');
  const clauses: string[]=[];
  for(const source of ['AZN','USD','EUR'] as const){
    const sourceRate=rates.aznPerUnit[source],displayRate=rates.aznPerUnit[display];
    if(!(sourceRate>0&&displayRate>0))continue;
    const lower=min==null?'':`,${field}.gte.${(Number(min)*displayRate/sourceRate).toFixed(6)}`;
    const upper=max==null?'':`,${field}.lte.${(Number(max)*displayRate/sourceRate).toFixed(6)}`;
    clauses.push(`and(currency.eq.${source}${lower}${upper})`);
  }
  return clauses.join(',');
}

export async function listCategory(client: SupabaseClient, category: Category, options: {from?:number;to?:number;search?:string;brand?:string;model?:string;region?:string;minPrice?:string;maxPrice?:string;yearMin?:string;yearMax?:string;promotionsOnly?:boolean;filters?:Record<string,string>;displayCurrency?:CurrencyCode} = {}) {
  const {from=0,to=19,search='',brand='',model='',region='',minPrice='',maxPrice='',yearMin='',yearMax='',promotionsOnly=false,filters={}}=options;
  const normalized={...filters};if(brand)normalized.brand=brand;if(model)normalized.model=model;if(region)normalized.region=region;
  if(minPrice)normalized[category.key==='rent'?'daily_price':'price']=minPrice;if(maxPrice)normalized[category.key==='rent'?'daily_price_max':'price_max']=maxPrice;
  if(yearMin)normalized.year_min=yearMin;if(yearMax)normalized.year_max=yearMax;
  const start=Math.max(0,Math.trunc(from)),end=Math.max(start,Math.trunc(to)),pageSize=Math.min(100,end+1);
  let cursor:PublicFeedCursor|null=null;const rows:Listing[]=[];let passed=0,hasMore=true;
  while(passed<=end&&hasMore){
    const page=await listPublicFeedPage(client,category.key,{cursor,pageSize,search,filters:normalized,displayCurrency:options.displayCurrency,minPrice,maxPrice,promotionsOnly});
    if(!page.items.length)break;
    const next=passed+page.items.length;
    if(next>start)rows.push(...page.items.slice(Math.max(0,start-passed)));
    passed=next;cursor=page.nextCursor;hasMore=page.hasMore;
  }
  return rows.slice(0,end-start+1);
}

// Batch signing preserves Storage authorization for each path. The bounded
// fallback is used only by older clients/test adapters without batch support.
async function signListingMedia(client:SupabaseClient,category:Pick<Category,'bucket'>,rows:Record<string,any>[]):Promise<Media[]>{
  if(!rows.length)return [];
  const storage=client.storage.from(category.bucket);
  if(typeof storage.createSignedUrls!=='function'){
    const media=await Promise.all(rows.map(async item=>{
      const {data:signed,error:signedError}=await storage.createSignedUrl(item.storage_path,3600);
      if(signedError||!signed?.signedUrl)return null;
      let poster_url:string|undefined;
      if(item.media_type==='video'&&typeof item.poster_path==='string'){
        const poster=await storage.createSignedUrl(item.poster_path,3600);
        if(!poster.error&&poster.data?.signedUrl)poster_url=poster.data.signedUrl;
      }
      return {...item,url:signed.signedUrl,poster_url} as Media;
    }));
    return media.filter(Boolean) as Media[];
  }
  const paths=[...new Set(rows.flatMap(item=>[item.storage_path,...(item.media_type==='video'&&typeof item.poster_path==='string'?[item.poster_path]:[])]))];
  const urls=new Map<string,string>();
  for(let offset=0;offset<paths.length;offset+=100){
    const result=await storage.createSignedUrls(paths.slice(offset,offset+100),3600);
    if(result.error)throw result.error;
    for(const row of result.data||[])if(!row.error&&row.path&&row.signedUrl)urls.set(row.path,row.signedUrl);
  }
  return rows.flatMap(item=>{const url=urls.get(item.storage_path);return url?[{...item,url,poster_url:urls.get(item.poster_path)} as Media]:[];});
}
const MEDIA_SELECT='id,listing_id,storage_path,poster_path,media_type,sort_order,is_cover,created_at';
const validMedia=(row:Record<string,any>)=>typeof row.storage_path==='string'&&['image','video'].includes(row.media_type);
export async function attachMedia(client: SupabaseClient, category: Category, listing: Listing): Promise<Listing> {
  const {data,error}=await client.from(category.mediaTable).select(MEDIA_SELECT).eq('listing_id',listing.id).order('sort_order',{ascending:true}).order('created_at',{ascending:true});
  if(error)throw error;
  const rows=(data||[]).filter((item:Record<string,any>)=>item.listing_id===listing.id&&validMedia(item));
  return {...listing,_media:await signListingMedia(client,category,rows)};
}

/** One media query + batch signing for visible cards, never the full galleries. */
export async function attachCardMedia(client:SupabaseClient,category:Category,listings:Listing[]):Promise<Listing[]>{
  if(!listings.length)return [];
  if(category.key==='dealer'&&listings.some(row=>row._source==='vehicle')){const groups=await Promise.all([attachCardMedia(client,category,listings.filter(row=>row._source!=='vehicle')),attachCardMedia(client,categoryConfig('cars')!,listings.filter(row=>row._source==='vehicle'))]);const byKey=new Map(groups.flat().map(row=>[row._source+':'+row.id,row]));return listings.map(row=>byKey.get(row._source+':'+row.id)||row);}
  const ids=new Set(listings.map(row=>row.id));
  const grouped=new Map<string,Record<string,any>[]>();
  // Covers first; the bounded fallback handles older listings without a cover.
  const fields=client.from(category.mediaTable).select(MEDIA_SELECT);
  const {data,error}=await fields.in('listing_id',[...ids]).eq('is_cover',true).order('sort_order',{ascending:true}).order('created_at',{ascending:true});
  if(error)throw error;
  for(const row of data||[])if(ids.has(row.listing_id)&&validMedia(row)){const group=grouped.get(row.listing_id)||[];group.push(row);grouped.set(row.listing_id,group);}
  const missing=[...ids].filter(id=>!grouped.get(id)?.some(row=>row.media_type==='image'));
  // Only cards lacking a cover need one per-listing fallback; limit server work.
  await mapBounded(missing,4,async id=>{
    const images=await client.from(category.mediaTable).select(MEDIA_SELECT).eq('listing_id',id).eq('media_type','image').order('sort_order',{ascending:true}).order('created_at',{ascending:true}).limit(1);
    if(images.error)throw images.error;
    const fallback=images.data?.[0];
    if(fallback&&fallback.listing_id===id&&validMedia(fallback)){grouped.set(id,[fallback]);return;}
    const videos=await client.from(category.mediaTable).select(MEDIA_SELECT).eq('listing_id',id).eq('media_type','video').order('sort_order',{ascending:true}).order('created_at',{ascending:true}).limit(1);
    if(videos.error)throw videos.error;
    const video=videos.data?.[0];if(video&&video.listing_id===id&&validMedia(video))grouped.set(id,[video]);
  });
  const selected=[...grouped.values()].flatMap(rows=>[rows.find(row=>row.media_type==='image')||rows[0]]);
  const media=await signListingMedia(client,category,selected);
  const byListing=new Map<string,Media[]>();
  for(const item of media){const id=String(item.listing_id),group=byListing.get(id)||[];group.push(item);byListing.set(id,group);}
  return listings.map(row=>({...row,_media:byListing.get(row.id)||[],_mediaFetchedAt:Date.now()}));
}

/** Delete a listing and its media using the same owner/path checks as the web lifecycle. */
export async function deleteOwnedListing(client: SupabaseClient, category: Category, listing: Listing): Promise<void> {
  const { data: auth, error: authError } = await client.auth.getUser();
  if (authError) throw authError;
  const ownerId = auth.user?.id;
  if (!ownerId || listing.owner_id !== ownerId) throw new Error('Elanı silmək üçün sahiblik təsdiqlənməlidir.');
  const sourceConfig: Record<ListingSource, { table: string; mediaTable: string; bucket: string }> = {
    vehicle: { table: 'vehicle_listings', mediaTable: 'listing_media', bucket: 'listing-media' },
    marketplace: { table: 'marketplace_listings', mediaTable: 'marketplace_listing_media', bucket: 'marketplace-media' },
    service_provider: { table: 'service_provider_listings', mediaTable: 'service_provider_media', bucket: 'provider-media' },
    auto_dealer: { table: 'auto_dealer_listings', mediaTable: 'auto_dealer_media', bucket: 'auto-dealer-media' },
  };
  const config = sourceConfig[category.source];
  const parent = await client.from(config.table).select('id,owner_id').eq('id', listing.id).eq('owner_id', ownerId).maybeSingle();
  if (parent.error) throw parent.error;
  if (!parent.data || parent.data.owner_id !== ownerId) throw new Error('Elan tapılmadı və ya artıq silinib.');
  const media = await client.from(config.mediaTable).select('id,storage_path,poster_path').eq('listing_id', listing.id).eq('owner_id', ownerId);
  if (media.error) throw media.error;
  const rows = media.data || [];
  const paths = [...new Set(rows.flatMap((row: Record<string, any>) => [row.storage_path,row.poster_path].filter((path):path is string=>typeof path==='string'&&path.length>0)))];
  if (paths.some(path => typeof path !== 'string' || !path.startsWith(`${ownerId}/${listing.id}/`) || path.split('/').length !== 3 || !path.split('/')[2])) {
    throw new Error('Elan mediasının sahibliyi təsdiqlənmədi; elan silinmədi.');
  }
  for (let offset = 0; offset < paths.length; offset += 100) {
    const batch = paths.slice(offset, offset + 100);
    const removed = await client.storage.from(config.bucket).remove(batch);
    if (removed.error || !Array.isArray(removed.data) || batch.some(path => !removed.data.some((file: Record<string, any>) => file.name === path))) {
      throw new Error('Elan mediası tam silinmədi. Elan dəyişdirilmədi; yenidən yoxlayın.');
    }
  }
  if (rows.length) {
    const deletedMedia = await client.from(config.mediaTable).delete().eq('listing_id', listing.id).eq('owner_id', ownerId).select('id');
    if (deletedMedia.error || !Array.isArray(deletedMedia.data) || deletedMedia.data.length !== rows.length) {
      throw new Error('Elan mediasının qeydləri təmizlənmədi. Elan silinmədi; yenidən yoxlayın.');
    }
  }
  const deleted = await client.from(config.table).delete().eq('id', listing.id).eq('owner_id', ownerId).select('id');
  if (deleted.error || !Array.isArray(deleted.data) || deleted.data.length !== 1 || deleted.data[0].id !== listing.id) {
    throw new Error('Elan silinmədi. Sahiblik və statusu yeniləyib yoxlayın.');
  }
}

/** Create only a server-priced, idempotent pending intent. It never charges or activates. */
export async function createPromotionPaymentIntent(client: SupabaseClient, listing: Listing, planCode: string, requestId: string) {
  const { data, error } = await client.rpc('austa_create_promotion_payment_intent', {
    p_source: listing._source, p_listing_id: listing.id, p_plan_code: planCode, p_request_id: requestId,
  });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  if (!row || row.status !== 'pending' || row.currency !== 'AZN' || !Number.isInteger(Number(row.amount_minor)) || Number(row.amount_minor) < 1) {
    throw new Error('Ödəniş sorğusunun təhlükəsiz statusu təsdiqlənmədi.');
  }
  return { id: String(row.intent_id), amountMinor: Number(row.amount_minor), currency: row.currency as 'AZN', status: 'pending' as const };
}

export async function getListing(client: SupabaseClient, category: Category, id: string, onPublicReady?: (listing:Listing)=>void, onVerifiedActor?: (id:string)=>void) {
  // Authentication is optional for public detail. A missing, expired, or
  // temporarily unreadable session must not block the consent-aware public DTO.
  const publicRead=readPublicListing(client,category,id).then(value=>({value,error:null}),error=>({value:null,error}));
  let auth: { user: { id: string } | null } = { user: null };
  const authRead=(async()=>{try {
    const result=await client.auth.getUser();
    if(!result.error&&result.data.user?.id)auth={user:result.data.user};
  } catch {
    // Continue as a guest; owner-only fallback below is simply unavailable.
  }})();
  // Public reads use the consent-aware DTO. Only a missing/private row is
  // followed by an owner-scoped projection; raw VIN comes from the owner RPC.
  const publicResult=await publicRead;if(publicResult.error)throw publicResult.error;
  let listing:Listing|null=publicResult.value;
  if(listing?.status==='active')onPublicReady?.(listing);
  // Once the public row is freshly authorized, start media hydration alongside
  // the outstanding actor lookup. Nothing from this request is exposed until
  // the actor and optional owner-only projection have been checked.
  const mediaRead=listing?.status==='active'
    ? attachMedia(client,category,listing).then(value=>({value,error:null}),error=>({value:null,error}))
    : null;
  await authRead;
  if(auth.user&&(!listing||listing.owner_id===auth.user.id)){
    const owned:any=await client.from(SOURCE_TABLE[category.source]).select(OWNER_LISTING_SELECT[category.source] as any).eq('id',id).eq('owner_id',auth.user.id).maybeSingle();
    if(owned.error)throw owned.error;
    if(owned.data?.owner_id===auth.user.id){
      const row=owned.data;
      // Use the authoritative public expiry when present, otherwise match the provider lifecycle.
      const published=Date.parse(row.published_at||row.created_at);
      const expires_at=row.expires_at||(category.source==='service_provider'&&['active','expired'].includes(row.status)
        ? listing?.expires_at||(Number.isFinite(published)?new Date(published+30*86400000).toISOString():null):null);
      listing={...row,expires_at,status:row.status==='active'&&expires_at&&Date.parse(expires_at)<=Date.now()?'expired':row.status,_category:category.key,_source:category.source} as Listing;
      if(category.source==='vehicle'){
        const vin=await readOwnedVehicleVin(client,id);
        listing.vin=vin;
      }
    }
  }
  if(!listing||(listing.status!=='active'&&listing.owner_id!==auth.user?.id))return null;
  onVerifiedActor?.(auth.user?.id||'');
  if(mediaRead){
    const media=await mediaRead;
    if(media.error)throw media.error;
    return {...listing,_media:media.value?._media||[]};
  }
  return attachMedia(client,category,listing);
}

export async function readOwnedVehicleVin(client:SupabaseClient,id:string):Promise<string|null>{
  const {data,error}=await client.rpc('austa_get_owned_vehicle_listing_vin',{p_listing_id:id});
  if(error)throw error;
  return typeof data==='string'?data:null;
}

/** Public, verified seller profile listings only; respects each category's existing read policy. */
export async function listSellerProfileListings(client: SupabaseClient, sellerProfileId: string, scope?: CategoryKey): Promise<Listing[]> {
  const results = await mapBounded(CATEGORIES.filter(category=>!scope||category.key===scope),4,async category => {
    const { data, error } = await client.from('austa_public_listing_feed').select('*').eq('category',category.key)
      .eq('payload->>seller_profile_id', sellerProfileId).eq('status','active').order('sort_bucket',{ascending:true})
      .order('sort_at',{ascending:false}).order('source',{ascending:true}).order('id',{ascending:false}).limit(12);
    if (error) return [] as Listing[];
    return (data||[]).filter((row:Record<string,any>)=>row.status==='active'&&row.category===category.key&&row.payload?.seller_profile_id===sellerProfileId).map((row:Record<string,any>)=>feedPayload(row,category.key));
  });
  return hydrateCardGroups(client,sortListings(results.flat()));
}

// Batch visible cards by physical media table, in groups small enough for
// PostgREST URL limits. Keep original order and never mix identical IDs in
// separate listing sources; full galleries are still fetched on detail open.
async function hydrateCardGroups(client:SupabaseClient,items:Listing[]):Promise<Listing[]>{
  const groups=new Map<ListingSource,Listing[]>();
  for(const item of items){const rows=groups.get(item._source)||[];rows.push(item);groups.set(item._source,rows);}
  const hydrated=new Map<string,Listing>();
  await mapBounded([...groups.values()],2,async rows=>{
    const category=CATEGORIES.find(c=>c.source===rows[0]._source)!;
    for(let i=0;i<rows.length;i+=40){
      for(const item of await attachCardMedia(client,category,rows.slice(i,i+40)))hydrated.set(item._source+':'+item.id,item);
    }
  });
  return items.map(item=>hydrated.get(item._source+':'+item.id)||item);
}

export async function getFavorites(client: SupabaseClient) {
  const {data:auth,error:authError}=await client.auth.getUser();
  if(authError)throw authError;
  if(!auth.user) return {signedOut:true,listings:[] as Listing[]};
  const ownerId=auth.user.id;
  const {data,error}=await client.from('listing_favorites').select('listing_source,listing_id').eq('user_id',ownerId);
  if(error) throw error;
  const groups=new Map<ListingSource,Set<string>>();
  for(const row of data||[]){
    const source=row.listing_source as ListingSource;
    if(!Object.hasOwn(FAVORITE_SOURCE,source)||typeof row.listing_id!=='string')continue;
    const ids=groups.get(source)||new Set<string>();ids.add(row.listing_id);groups.set(source,ids);
  }
  const items=new Map<string,Listing>();
  await mapBounded([...groups.entries()],4,async ([source,keys])=>{
    const ids=[...keys];
    for(let i=0;i<ids.length;i+=40){
      const batch=ids.slice(i,i+40);
      const {data:rows,error}=await client.from('austa_public_listing_feed').select('*').eq('source',source).in('id',batch).eq('status','active');
      if(error)throw error;
      for(const row of rows||[]){
        const category=categoryConfig(row.category);
        if(row.source!==source||row.status!=='active'||!batch.includes(row.id)||category?.source!==source)continue;
        items.set(source+':'+row.id,feedPayload(row,category.key));
      }
    }
  });
  const ordered=(data||[]).flatMap(row=>{const item=items.get(row.listing_source+':'+row.listing_id);return item?[item]:[];});
  const listings=await hydrateCardGroups(client,ordered);
  // Session could have changed while network requests were in flight.
  const fresh=await client.auth.getUser();
  if(fresh.error)throw fresh.error;
  if(fresh.data.user?.id!==ownerId)return {signedOut:!fresh.data.user,listings:[] as Listing[]};
  return {signedOut:false,listings};
}

/** Fetch the authenticated user's compact favorite key set for consistent card hearts. */
export async function getFavoriteKeys(client: SupabaseClient): Promise<Set<string>> {
  const {data:auth,error:authError}=await client.auth.getUser();
  if(authError)throw authError;
  if(!auth.user)return new Set();
  const {data,error}=await client.from('listing_favorites').select('listing_source,listing_id').eq('user_id',auth.user.id);
  if(error)throw error;
  return new Set((data||[]).map((row:any)=>`${row.listing_source}:${row.listing_id}`));
}

export async function toggleFavorite(client:SupabaseClient, listing:Listing) {
  const {data:auth,error:authError}=await client.auth.getUser();
  if(authError||!auth.user) throw new Error('Seçilmişlər üçün əvvəlcə hesabınıza daxil olun.');
  const source=listing._source, fk=FAVORITE_FK[source];
  const {data:existing,error}=await client.from('listing_favorites').select('listing_id').eq('user_id',auth.user.id).eq('listing_source',source).eq('listing_id',listing.id).maybeSingle();
  if(error) throw error;
  if(existing) { const result=await client.from('listing_favorites').delete().eq('user_id',auth.user.id).eq('listing_source',source).eq('listing_id',listing.id); if(result.error) throw result.error; return false; }
  const result=await client.from('listing_favorites').insert({user_id:auth.user.id,[fk]:listing.id});
  if(result.error) throw result.error;
  return true;
}

export type VideoEngagement={view_count:number;like_count:number;comment_count:number;viewer_liked:boolean};
export type VideoComment={comment_id:string;body:string;created_at:string;is_mine:boolean};
export async function getVideoEngagement(client:SupabaseClient,listing:Listing,signal?:AbortSignal):Promise<VideoEngagement>{
  const request=client.rpc('austa_get_video_engagement',{p_source:listing._source,p_listing_id:listing.id});
  const {data,error}=await (signal?request.abortSignal(signal):request);
  if(error)throw error;const row=Array.isArray(data)?data[0]:data;
  if(!row)throw new Error('Video statistikası hazırda əlçatan deyil.');
  return {view_count:Number(row.view_count)||0,like_count:Number(row.like_count)||0,comment_count:Number(row.comment_count)||0,viewer_liked:Boolean(row.viewer_liked)};
}
export async function recordVideoView(client:SupabaseClient,listing:Listing,visitorId:string):Promise<number>{
  const {data,error}=await client.rpc('austa_record_video_view',{p_source:listing._source,p_listing_id:listing.id,p_visitor_id:visitorId});
  if(error)throw error;return Number(data)||0;
}
export async function toggleVideoLike(client:SupabaseClient,listing:Listing):Promise<boolean>{
  const {data,error}=await client.rpc('austa_toggle_video_like',{p_source:listing._source,p_listing_id:listing.id});
  if(error)throw error;return Boolean(data);
}
export async function listVideoComments(client:SupabaseClient,listing:Listing):Promise<VideoComment[]>{
  const {data,error}=await client.rpc('austa_list_video_comments',{p_source:listing._source,p_listing_id:listing.id});
  if(error)throw error;return Array.isArray(data)?data as VideoComment[]:[];
}
export async function addVideoComment(client:SupabaseClient,listing:Listing,body:string):Promise<VideoComment>{
  const {data,error}=await client.rpc('austa_add_video_comment',{p_source:listing._source,p_listing_id:listing.id,p_body:body});
  if(error)throw error;const row=Array.isArray(data)?data[0]:data;if(!row)throw new Error('Şərh göndərilmədi. Yenidən cəhd edin.');return row as VideoComment;
}
export async function deleteVideoComment(client:SupabaseClient,commentId:string):Promise<boolean>{
  const {data,error}=await client.rpc('austa_delete_video_comment',{p_comment_id:commentId});if(error)throw error;return Boolean(data);
}
