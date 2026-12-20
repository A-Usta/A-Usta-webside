import {cabinetError} from '../lib/cabinet-errors';
import {useCallback,useEffect,useRef,useState} from 'react';
import {StyleSheet} from 'react-native';
import {View,Text,TextInput,Pressable,Feather} from '../lib/themed-native';
import type {SupabaseClient} from '@supabase/supabase-js';
import * as DocumentPicker from 'expo-document-picker';
import {File} from 'expo-file-system';
import * as Crypto from 'expo-crypto';
import * as Location from 'expo-location';
import {updateProviderLocation} from '../lib/service-orders';
import {normalizeAzerbaijaniPhone} from '../lib/phone-auth';
import {attachmentExtension,validateAttachmentBlob} from '../lib/service-attachments';

export const SERVICE_ROLES={
 mechanic:{title:'Usta çağır',sector:'İxtisas və xidmətlər',key:'mechanic_service'},
 tow:{title:'Evakuator',sector:'Evakuator növü və imkanları',key:'tow_service'},
 cargo:{title:'Yükdaşıma',sector:'Nəqliyyat və daşıma imkanları',key:'cargo_service'},
} as const;
type Role=keyof typeof SERVICE_ROLES;
const SERVICE_TYPES={mechanic:'mechanic_mobile',tow:'tow',cargo:'cargo'} as const;
const isRole=(v:unknown):v is Role=>typeof v==='string'&&Object.prototype.hasOwnProperty.call(SERVICE_ROLES,v);
const statuses:Record<string,string>={pending:'Yoxlanılır',approved:'Təsdiqlənib',rejected:'İmtina edilib'};
type Profile={role:string;is_active:boolean;full_name:string|null;phone:string|null;region:string|null};
type Kyc={requested_role:string;kyc_status:string;auto_check_status:string;auto_check_reason?:string;rejection_reason?:string;id_document_path?:string;experience?:string;sector?:string;region?:string;address?:string;updated_at?:string};
type Form={role:Role|'';name:string;phone:string;fin:string;experience:string;sector:string;region:string;address:string};
const blank:Form={role:'',name:'',phone:'',fin:'',experience:'',sector:'',region:'',address:''};
const fields=['name','phone','fin','experience','sector','region','address'] as const;
const eligible=(p:Profile|null,r:Kyc|null)=>p?.is_active===true&&r?.kyc_status==='approved'&&p.role===r.requested_role&&isRole(r.requested_role);
const canSubmit=(r:Kyc|null)=>!r||r.kyc_status==='rejected'||(r.kyc_status==='pending'&&(!r.id_document_path||r.auto_check_status==='failed'));
function Button({label,onPress,disabled=false,primary=false}:{label:string;onPress:()=>void;disabled?:boolean;primary?:boolean}){return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[s.button,primary&&s.primary,disabled&&{opacity:.45}]}><Text style={[s.buttonText,primary&&{color:'#fff'}]}>{label}</Text></Pressable>;}
export function ProfessionalCabinet({client,owner,refreshKey}:{client:SupabaseClient;owner:string;refreshKey:boolean}){
 const [profile,setProfile]=useState<Profile|null>(null),[row,setRow]=useState<Kyc|null>(null),[loaded,setLoaded]=useState(false),[form,setForm]=useState<Form>(blank),[file,setFile]=useState<DocumentPicker.DocumentPickerAsset|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [serviceActive,setServiceActive]=useState(false);
 const live=useRef(true),lock=useRef(false),generation=useRef(0);
 const guard=useCallback(async(epoch:number)=>{const result=await client.auth.getUser();if(!live.current||epoch!==generation.current||result.error||result.data.user?.id!==owner)throw Error('Hesab dəyişib. Bölməni yenidən açın.');},[client,owner]);
 const reload=useCallback(async(epoch:number)=>{
  await guard(epoch);
  const [p,k]=await Promise.all([client.from('profiles').select('role,is_active,full_name,phone,region').eq('id',owner).maybeSingle(),client.from('provider_profiles').select('requested_role,kyc_status,auto_check_status,auto_check_reason,rejection_reason,id_document_path,experience,sector,region,address,updated_at').eq('user_id',owner).maybeSingle()]);
  await guard(epoch);if(p.error||k.error||!p.data)throw Error('Peşəkar hesab məlumatları yüklənmədi.');
  const result=k.data as Kyc|null;let active=false;if(eligible(p.data,result)&&result&&isRole(result.requested_role)){const svc=await client.from('provider_services').select('is_active').eq('provider_id',owner).eq('service_type',SERVICE_TYPES[result.requested_role]).maybeSingle();await guard(epoch);if(svc.error)throw svc.error;active=svc.data?.is_active===true;}setServiceActive(active);setProfile(p.data);setRow(result);setLoaded(true);setForm({...blank,role:isRole(result?.requested_role)?result.requested_role:'',name:p.data.full_name||'',phone:p.data.phone||'',region:result?.region||p.data.region||'',experience:result?.experience||'',sector:result?.sector||'',address:result?.address||''});setFile(null);
 },[client,owner,guard]);
 const refresh=useCallback(async()=>{if(lock.current)return;lock.current=true;setBusy(true);setError('');setNotice('');const epoch=generation.current;try{await reload(epoch);}catch(e){if(live.current&&epoch===generation.current){setLoaded(false);setError(cabinetError(e,'Məlumatlar yüklənmədi.'));}}finally{if(live.current&&epoch===generation.current){lock.current=false;setBusy(false);}}},[reload]);
 useEffect(()=>{live.current=true;const auth=client.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'||(event==='SIGNED_IN'&&session?.user.id!==owner)){generation.current++;setLoaded(false);setServiceActive(false);setProfile(null);setRow(null);setForm(blank);setFile(null);setError('Hesab dəyişdi. Bölməni yenidən açın.');setBusy(false);lock.current=false;}}).data.subscription;void refresh();return()=>{live.current=false;generation.current++;lock.current=false;auth.unsubscribe();};},[client,owner,refresh]);
 useEffect(()=>{if(refreshKey)void refresh();},[refreshKey,refresh]);
 const choose=async()=>{const epoch=generation.current;try{const result=await DocumentPicker.getDocumentAsync({type:['image/jpeg','image/png','image/webp'],copyToCacheDirectory:true,multiple:false});if(live.current&&epoch===generation.current&&!result.canceled)setFile(result.assets[0]);}catch{if(live.current)setError('Şəkil seçilə bilmədi.');}};
 const submit=async()=>{
  if(lock.current)return;
  const phone=normalizeAzerbaijaniPhone(form.phone),fin=form.fin.trim().toUpperCase();
  if(!isRole(form.role)||!phone||!/^[A-Z0-9]{7}$/.test(fin)||fields.filter(k=>!['phone','fin'].includes(k)).some(k=>!form[k].trim()||form[k].trim().length>200)||!file){setError('Xidmət növünü, bütün məlumatları və şəxsiyyət şəklini düzgün daxil edin.');return;}
  lock.current=true;setBusy(true);setError('');setNotice('');const epoch=generation.current;
  try{
   const mime=(file.mimeType||'').toLowerCase();if(!['image/jpeg','image/png','image/webp'].includes(mime))throw Error('JPEG, PNG və WebP şəkli seçin.');
   await guard(epoch);const source=new File(file.uri);if(!source.size||source.size>10*1024*1024)throw Error('Şəkil maksimum 10 MB olmalıdır.');
   const response=await fetch(file.uri);if(!response.ok)throw Error('Şəkil oxunmadı.');const blob=await response.blob();await validateAttachmentBlob(mime,blob,file.size);const bytes=await blob.arrayBuffer();
   await guard(epoch);const path=owner+'/'+Crypto.randomUUID()+'.'+attachmentExtension(mime);
   const upload=await client.storage.from('austa-kyc').upload(path,bytes,{contentType:mime,upsert:false});if(upload.error)throw Error('Şəxsiyyət sənədi yüklənmədi.');
   await guard(epoch);const result=await client.rpc('austa_submit_my_service_provider',{p_role:form.role,p_name:form.name.trim(),p_phone:phone,p_fin:fin,p_experience:form.experience.trim(),p_sector:form.sector.trim(),p_region:form.region.trim(),p_address:form.address.trim(),p_document_path:path});
   if(result.error)throw result.error;await reload(epoch);setNotice('Müraciət göndərildi. Yekun təsdiq statusunu izləyə bilərsiniz.');
  }catch(e){if(live.current&&epoch===generation.current)setError(cabinetError(e,'Müraciət göndərilmədi. Statusu yeniləyib təkrar yoxlayın.'));}
  finally{if(live.current&&epoch===generation.current){lock.current=false;setBusy(false);}}
 };
 const availability=async(active:boolean)=>{if(lock.current||!eligible(profile,row)||!row||!isRole(row.requested_role))return;const epoch=generation.current,type=SERVICE_TYPES[row.requested_role];lock.current=true;setBusy(true);setError('');setNotice('');try{await guard(epoch);if(active){const perm=await Location.requestForegroundPermissionsAsync();if(perm.status!=='granted'){setError('Lokasiya icazəsi verilmədi.');return;}const fix=await Location.getCurrentPositionAsync({accuracy:Location.Accuracy.Balanced});await guard(epoch);await updateProviderLocation(client,fix.coords.latitude,fix.coords.longitude);await guard(epoch);const r=await client.from('provider_services').upsert({provider_id:owner,service_type:type,is_active:true},{onConflict:'provider_id,service_type'});if(r.error)throw r.error;}else{const r=await client.from('provider_services').update({is_active:false}).eq('provider_id',owner).eq('service_type',type);if(r.error)throw r.error;}await reload(epoch);setNotice(active?'Xidmət aktivdir. Yaxın sifarişlər üçün lokasiya aktual olmalıdır.':'Yeni sifariş təklifləri dayandırıldı.');}catch(e){if(live.current&&epoch===generation.current)setError(cabinetError(e,'Xidmət statusu dəyişmədi. Lokasiya icazəsini və hesabı yoxlayın.'));}finally{if(live.current&&epoch===generation.current){lock.current=false;setBusy(false);}}};
 const names:Record<typeof fields[number],string>={name:'Ad və soyad',phone:'Telefon (+994)',fin:'FIN kodu',experience:'İş təcrübəsi',sector:form.role?SERVICE_ROLES[form.role].sector:'Xidmət istiqaməti',region:'Şəhər / rayon',address:'İş ünvanı'};
 return <View style={{gap:12}}>
  <View style={s.card}><View style={s.head}><Feather name="briefcase" size={24} color="#176244"/><Text style={s.title}>{row&&isRole(row.requested_role)?SERVICE_ROLES[row.requested_role].title:'Peşəkar qeydiyyat'}</Text></View>
   <Text style={s.status}>{!loaded?'Məlumatlar yoxlanılır…':row?statuses[row.kyc_status]||'Status əlçatan deyil':'Qeydiyyat aparılmayıb'}</Text>
   {row?.updated_at&&<Text style={s.help}>Yenilənib: {new Date(row.updated_at).toLocaleString('az-AZ')}</Text>}
   {row?.rejection_reason&&<Text style={s.error}>İmtina səbəbi: {row.rejection_reason}</Text>}
   {row?.kyc_status==='pending'&&<Text style={s.help}>{row.auto_check_status==='passed'?'Texniki yoxlama keçib. Yekun təsdiq gözlənilir.':row.auto_check_reason||'Müraciət yoxlanılır.'}</Text>}
   {loaded&&profile?.is_active!==true&&<Text style={s.help}>Hesab aktiv deyil. Dəstəyə müraciət edin.</Text>}{loaded&&profile?.is_active===true&&!['customer','mechanic','tow','cargo'].includes(profile.role)&&<Text style={s.help}>{profile.role==='admin'?'Admin hesabının səlahiyyətləri qorunur. Peşəkar qeydiyyat üçün ayrıca şəxsi hesabla daxil olun.':'Mövcud hesab rolu qeydiyyata uyğun deyil. Şəxsi hesabla daxil olun və ya dəstəyə müraciət edin.'}</Text>}<Button label="Statusu yenilə" disabled={busy} onPress={()=>void refresh()}/>
   {loaded&&eligible(profile,row)&&row&&isRole(row.requested_role)?<><Text style={s.help}>Yalnız {SERVICE_ROLES[row.requested_role].title} üzrə sifariş təklifləri gələcək.</Text><Text style={s.status}>{serviceActive?"Xidmət aktivdir":"Xidmət hazır deyil"}</Text><Button label={serviceActive?"Lokasiyanı yenilə":"Xidmətə hazır ol · lokasiyanı paylaş"} primary disabled={busy} onPress={()=>void availability(true)}/>{serviceActive&&<Button label="Yeni təklifləri dayandır" disabled={busy} onPress={()=>void availability(false)}/>}</>:row?.kyc_status==='approved'?<Text style={s.help}>Aktiv xidmət rolu təsdiqlənməlidir. Dəstəyə müraciət edin.</Text>:null}
  </View>
  {loaded&&profile?.is_active===true&&['customer','mechanic','tow','cargo'].includes(profile.role)&&canSubmit(row)&&<View style={s.card}>
   <Text style={s.title}>Peşəkar qeydiyyat</Text><Text style={s.help}>Xidmət növü</Text>
   {(Object.keys(SERVICE_ROLES) as Role[]).map(role=><Pressable key={role} accessibilityRole="radio" accessibilityState={{checked:form.role===role}} disabled={busy} onPress={()=>setForm(v=>({...v,role,sector:v.role===role?v.sector:''}))} style={[s.button,form.role===role&&s.selected]}><Text style={s.buttonText}>{SERVICE_ROLES[role].title}</Text></Pressable>)}
   {fields.map(k=><View key={k} style={{gap:5}}><Text style={s.help}>{names[k]}</Text><TextInput editable={!busy} style={s.input} value={form[k]} onChangeText={v=>setForm(old=>({...old,[k]:v}))} maxLength={k==='fin'?7:k==='phone'?20:200} autoCapitalize={k==='fin'?'characters':'sentences'} keyboardType={k==='phone'?'phone-pad':'default'}/></View>)}
   <Button label={file?'Şəkil seçilib · dəyiş':'Şəxsiyyət vəsiqəsinin şəklini seç'} disabled={busy} onPress={()=>void choose()}/>
   <Text style={s.help}>Yalnız KYC yoxlaması üçün, ictimai profildə göstərilmir. JPEG, PNG, WebP; maksimum 10 MB.</Text>
   <Button label={busy?'Göndərilir…':'Müraciəti göndər'} primary disabled={busy} onPress={()=>void submit()}/>
  </View>}
  {!!error&&<Text accessibilityRole="alert" style={s.error}>{error}</Text>}
  {!!notice&&<Text accessibilityLiveRegion="polite" style={s.help}>{notice}</Text>}
 </View>;
}
const s=StyleSheet.create({card:{padding:16,borderWidth:1,borderColor:'#E8EBEF',borderRadius:14,backgroundColor:'#fff',gap:10},head:{flexDirection:'row',alignItems:'center',gap:10},title:{fontSize:17,fontWeight:'700',color:'#202A35',flexShrink:1},status:{fontSize:15,fontWeight:'700',color:'#176244'},help:{fontSize:13,color:'#626b76'},error:{fontSize:13,color:'#B42318'},button:{borderWidth:1,borderColor:'#D5DAE1',borderRadius:9,minHeight:44,padding:10,alignItems:'center',justifyContent:'center'},selected:{borderColor:'#176244',backgroundColor:'#EAF2ED'},primary:{backgroundColor:'#176244',borderColor:'#176244'},buttonText:{fontWeight:'600',color:'#202A35'},input:{borderWidth:1,borderColor:'#D5DAE1',borderRadius:9,minHeight:44,paddingHorizontal:12,color:'#202A35'}});
