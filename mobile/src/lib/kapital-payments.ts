import {Alert,Linking} from 'react-native';
import type {SupabaseClient} from '@supabase/supabase-js';
import {TEST_SUPABASE_URL,TEST_RENDER_API_URL} from './supabase';

export type KapitalTestKind='promotion'|'wallet'|'charging'|'service'|'ad'|'charging_session'|'card';
export type KapitalPayable={kind:'service'|'ad'|'charging_session';subject_id:string;reference_subject_id:string;description:string;amount_minor:number;receipt_id:string|null;state:string|null};
export type KapitalAd={id:string;description:string;placement:string;days:number;amount_minor:number|null};
export type KapitalSubjects={payable:KapitalPayable[];ad_requests:KapitalAd[];admin:boolean;ad_queue:KapitalAd[]};
export async function kapitalTestRequest<T>(client:SupabaseClient,path:string,body?:Record<string,unknown>):Promise<T>{
 if(!isKapitalTest()||(!['test-subjects','test-ad-request','test-quote','test-account'].includes(path)&&!/^test-status\/[0-9a-f-]{36}$/i.test(path)))throw new Error('TEST sorğusu düzgün deyil.');
 const {data,error}=await client.auth.getSession();
 if(error||!data.session?.access_token)throw new Error('Hesabınıza daxil olun.');
 const response=await fetch(TEST_RENDER_API_URL+'/payments/kapital/'+path,{method:body?'POST':'GET',redirect:'error',headers:{Authorization:'Bearer '+data.session.access_token,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
 const result=await response.json();
 if(!response.ok)throw new Error(result.message||'TEST sorğusu açıla bilmədi.');
 return result as T;
}
export function isKapitalTest(){
 return process.env.EXPO_PUBLIC_APP_ENV?.trim().toLowerCase()==='test'&&process.env.EXPO_PUBLIC_SUPABASE_URL?.trim()===TEST_SUPABASE_URL;
}
function approved(amount:number,kind:KapitalTestKind):Promise<boolean>{
 return new Promise(resolve=>Alert.alert('Kapital Bank TEST',`${(amount/100).toFixed(2)} AZN · Yalnız TEST kartı istifadə edin. ${kind==='card'?'Bankda TEST kartının tokeninin saxlanmasına razılıq verirsiniz. Avtomatik ödəniş aktiv deyil. ':''}Real balans və xidmət dəyişməyəcək.`,[{text:'Ləğv et',style:'cancel',onPress:()=>resolve(false)},{text:'TEST ödənişinə keç',onPress:()=>resolve(true)}],{cancelable:false}));
}
export async function openKapitalTestCheckout(client:SupabaseClient,kind:KapitalTestKind,subjectId:string,walletMinor:number|undefined,expectedMinor:number){
 if(!isKapitalTest()||!Number.isSafeInteger(expectedMinor)||expectedMinor<1)throw new Error('TEST ödəniş məlumatı düzgün deyil.');
 if(!await approved(expectedMinor,kind))return;
 const {data,error}=await client.auth.getSession();
 if(error||!data.session?.access_token)throw new Error('Hesabınıza daxil olun.');
 const response=await fetch(TEST_RENDER_API_URL+'/payments/kapital/test-checkout',{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+data.session.access_token,'Content-Type':'application/json'},body:JSON.stringify({kind,subject_id:subjectId,wallet_minor:walletMinor,expected_minor:expectedMinor,...(kind==='card'?{card_consent:true}:{})})});
 const r=await response.json();
 if(!response.ok||r.test!==true||r.amount_minor!==expectedMinor)throw new Error('TEST ödəniş sorğusu açılmadı.');
 if(r.state==='paid'){Alert.alert('Bank TEST ödənişini təsdiqləyib','Real xidmət dəyişməyib.');return;}
 if(r.state!=='pending'||typeof r.checkout_url!=='string')throw new Error('TEST ödənişi hazır deyil.');
 const u=new URL(r.checkout_url);
 if(u.origin!=='https://txpgtst.kapitalbank.az'||u.pathname!=='/flex'||u.username||u.password||u.hash||Array.from(u.searchParams.keys()).length!==2||!/^\d+$/.test(u.searchParams.get('id')||'')||!u.searchParams.get('password'))throw new Error('Bank TEST ünvanı təsdiqlənmədi.');
 await Linking.openURL(u.href);
}
export async function kapitalChargingRequest(client:SupabaseClient,companyId:string,code:string,type:'renew'|'change_plan'){
 const existing=await client.from('charging_subscription_requests').select('id,requested_plan_code,request_type').eq('company_id',companyId).eq('status','pending').maybeSingle();
 if(existing.error)throw existing.error;
 if(existing.data){if(existing.data.requested_plan_code!==code||existing.data.request_type!==type)throw new Error('Başqa paket sorğusu gözləyir.');return String(existing.data.id);}
 const result=await client.rpc('request_charging_plan_change',{p_company_id:companyId,p_plan_code:code,p_request_type:type});
 if(result.error)throw result.error;return String(result.data);
}

export async function kapitalTestPaySubject(client:SupabaseClient,kind:'service'|'charging_session',referenceId:string){
 const data=await kapitalTestRequest<KapitalSubjects>(client,'test-subjects');
 const row=data.payable.find(item=>item.kind===kind&&item.reference_subject_id===referenceId);
 if(!row)throw new Error('Təsdiqlənmiş TEST hesabı yoxdur.');
 return openKapitalTestCheckout(client,kind,row.subject_id,undefined,row.amount_minor);
}
