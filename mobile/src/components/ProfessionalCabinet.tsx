import {cabinetError} from '../lib/cabinet-errors';
import {useCallback,useEffect,useRef,useState} from 'react';
import {AppState,StyleSheet} from 'react-native';
import {View,Text,TextInput,Pressable} from '../lib/themed-native';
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
const REGISTRATION_CHOICES={mechanic:{title:'Usta kimi qeydiyyatdan keç',subtitle:'Avtomobil təmiri xidmətləri'},tow:{title:'Evakuator kimi qeydiyyatdan keç',subtitle:'Evakuasiya xidmətləri'},cargo:{title:'Yükdaşıma üzrə qeydiyyatdan keç',subtitle:'Yükdaşıma xidmətləri'}} as const;
type Role=keyof typeof SERVICE_ROLES;
const SERVICE_TYPES={mechanic:'mechanic_mobile',tow:'tow',cargo:'cargo'} as const;
const isRole=(v:unknown):v is Role=>typeof v==='string'&&Object.prototype.hasOwnProperty.call(SERVICE_ROLES,v);
type Profile={role:string;is_active:boolean;full_name:string|null;phone:string|null;region:string|null};
type Kyc={requested_role:string;kyc_status:string;auto_check_status:string;auto_check_reason?:string;rejection_reason?:string;id_document_path?:string;experience?:string;sector?:string;region?:string;address?:string;updated_at?:string};
type Application={id:string;requested_role:Role;status:'pending'|'approved'|'rejected';reason?:string};
type Form={role:Role|'';name:string;phone:string;fin:string;experience:string;sector:string;region:string;address:string};
const blank:Form={role:'',name:'',phone:'',fin:'',experience:'',sector:'',region:'',address:''};
const fields=['name','phone','fin','experience','sector','region','address'] as const;
const eligible=(p:Profile|null,r:Kyc|null)=>p?.is_active===true&&r?.kyc_status==='approved'&&p.role===r.requested_role&&isRole(r.requested_role);
const canSubmit=(r:Kyc|null)=>!r||r.kyc_status==='rejected'||(r.kyc_status==='pending'&&(!r.id_document_path||r.auto_check_status==='failed'));
function Button({label,onPress,disabled=false,primary=false}:{label:string;onPress:()=>void;disabled?:boolean;primary?:boolean}){return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[s.button,primary&&s.primary,disabled&&{opacity:.45}]}><Text style={[s.buttonText,primary&&{color:'#fff'}]}>{label}</Text></Pressable>;}
export function ProfessionalCabinet({client,owner,refreshKey}:{client:SupabaseClient;owner:string;refreshKey:boolean}){
 const [profile,setProfile]=useState<Profile|null>(null),[row,setRow]=useState<Kyc|null>(null),[application,setApplication]=useState<Application|null>(null),[loaded,setLoaded]=useState(false),[form,setForm]=useState<Form>(blank),[file,setFile]=useState<DocumentPicker.DocumentPickerAsset|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [registrationFix,setRegistrationFix]=useState<{latitude:number;longitude:number}|null>(null),[extra,setExtra]=useState({voen:'',about:'',vehicle_make:'',vehicle_model:'',vehicle_plate:'',vehicle_year:''});
 const [vehicleDoc,setVehicleDoc]=useState<DocumentPicker.DocumentPickerAsset|null>(null),[vehiclePhoto,setVehiclePhoto]=useState<DocumentPicker.DocumentPickerAsset|null>(null);
 const live=useRef(true),lock=useRef(false),generation=useRef(0);
 const guard=useCallback(async(epoch:number)=>{const result=await client.auth.getUser();if(!live.current||epoch!==generation.current||result.error||result.data.user?.id!==owner)throw Error('Hesab dəyişib. Bölməni yenidən açın.');},[client,owner]);
 const reload=useCallback(async(epoch:number)=>{
  await guard(epoch);
  const [p,k,a]=await Promise.all([client.from('profiles').select('role,is_active,full_name,phone,region').eq('id',owner).maybeSingle(),client.from('provider_profiles').select('requested_role,kyc_status,auto_check_status,auto_check_reason,rejection_reason,id_document_path,experience,sector,region,address,updated_at').eq('user_id',owner).maybeSingle(),client.rpc('austa_get_my_provider_application_v3')]);
  await guard(epoch);if(p.error||k.error||a.error||!p.data)throw p.error||k.error||a.error||Error('Peşəkar hesab məlumatları yüklənmədi.');
  const result=k.data as Kyc|null;setProfile(p.data);setRow(result);setApplication(a.data as Application|null);setLoaded(true);setForm({...blank,role:'',name:p.data.full_name||'',phone:p.data.phone||'',region:result?.region||p.data.region||'',experience:result?.experience||'',sector:result?.sector||'',address:result?.address||''});setFile(null);setVehicleDoc(null);setVehiclePhoto(null);
 },[client,owner,guard]);
 const refresh=useCallback(async()=>{if(lock.current)return;lock.current=true;setBusy(true);setError('');setNotice('');const epoch=generation.current;try{await reload(epoch);}catch(e){if(live.current&&epoch===generation.current){setLoaded(false);setProfile(null);setRow(null);setApplication(null);setForm(blank);setFile(null);setVehicleDoc(null);setVehiclePhoto(null);setRegistrationFix(null);setError(cabinetError(e,'Peşəkar qeydiyyat statusu yoxlanılmadı. Yenidən cəhd edin.'));}}finally{if(live.current&&epoch===generation.current){lock.current=false;setBusy(false);}}},[reload]);
 useEffect(()=>{live.current=true;const auth=client.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'||(event==='SIGNED_IN'&&session?.user.id!==owner)){generation.current++;setLoaded(false);setRegistrationFix(null);setProfile(null);setRow(null);setApplication(null);setForm(blank);setFile(null);setVehicleDoc(null);setVehiclePhoto(null);setError('Hesab dəyişdi. Bölməni yenidən açın.');setBusy(false);lock.current=false;}}).data.subscription;void refresh();return()=>{live.current=false;generation.current++;lock.current=false;auth.unsubscribe();};},[client,owner,refresh]);
 useEffect(()=>{if(refreshKey)void refresh();},[refreshKey,refresh]);
 const choose=async(setAsset:(asset:DocumentPicker.DocumentPickerAsset)=>void)=>{const epoch=generation.current;try{const result=await DocumentPicker.getDocumentAsync({type:['image/jpeg','image/png','image/webp'],copyToCacheDirectory:true,multiple:false});if(live.current&&epoch===generation.current&&!result.canceled)setAsset(result.assets[0]);}catch{if(live.current)setError('Şəkil seçilə bilmədi.');}};
 const submit=async()=>{
  if(lock.current||!loaded||profile?.is_active!==true||!['customer','mechanic','tow','cargo'].includes(profile.role)||application?.status==='pending'||(eligible(profile,row)&&form.role===row?.requested_role)||(!eligible(profile,row)&&!canSubmit(row)))return;
  const phone=normalizeAzerbaijaniPhone(form.phone),fin=form.fin.trim().toUpperCase();
  if(!registrationFix||!extra.about.trim()||(extra.voen&&!/^\d{10}$/.test(extra.voen))||(['tow','cargo'].includes(form.role)&&(!extra.vehicle_make.trim()||!extra.vehicle_model.trim()||!extra.vehicle_plate.trim()||!/^\d{4}$/.test(extra.vehicle_year)||Number(extra.vehicle_year)<1900||Number(extra.vehicle_year)>2100))||!isRole(form.role)||!phone||!/^[A-Z0-9]{7}$/.test(fin)||fields.filter(k=>!['phone','fin'].includes(k)).some(k=>!form[k].trim()||form[k].trim().length>200)||!file||(['tow','cargo'].includes(form.role)&&(!vehicleDoc||!vehiclePhoto))){setError('Xidmət növünü, bütün məlumatları, ilkin lokasiyanı və şəxsiyyət şəklini düzgün daxil edin.');return;}
  lock.current=true;setBusy(true);setError('');setNotice('');const epoch=generation.current;
  try{
   const uploadFile=async(asset:DocumentPicker.DocumentPickerAsset)=>{const mime=(asset.mimeType||'').toLowerCase();if(!['image/jpeg','image/png','image/webp'].includes(mime))throw Error('JPEG, PNG və WebP şəkli seçin.');await guard(epoch);const source=new File(asset.uri);if(!source.size||source.size>10*1024*1024)throw Error('Şəkil maksimum 10 MB olmalıdır.');const response=await fetch(asset.uri);if(!response.ok)throw Error('Şəkil oxunmadı.');const blob=await response.blob();await validateAttachmentBlob(mime,blob,asset.size);const bytes=await blob.arrayBuffer();await guard(epoch);const path=owner+'/'+Crypto.randomUUID()+'.'+attachmentExtension(mime);const upload=await client.storage.from('austa-kyc').upload(path,bytes,{contentType:mime,upsert:false});if(upload.error)throw Error('Şəxsiyyət sənədi yüklənmədi.');return path;};
   const path=await uploadFile(file);
   const evidence=vehicleDoc&&vehiclePhoto&&['tow','cargo'].includes(form.role)?{vehicle_document_path:await uploadFile(vehicleDoc),vehicle_photo_path:await uploadFile(vehiclePhoto)}:{};
   await guard(epoch);const result=await client.rpc('austa_submit_my_service_provider_v3',{p_role:form.role,p_name:form.name.trim(),p_phone:phone,p_fin:fin,p_experience:form.experience.trim(),p_sector:form.sector.trim(),p_region:form.region.trim(),p_address:form.address.trim(),p_document_path:path,p_details:{...extra,vehicle_year:extra.vehicle_year?Number(extra.vehicle_year):null,...registrationFix,...evidence}});
   if(result.error)throw result.error;await reload(epoch);setNotice('Müraciət göndərildi. Yekun təsdiq statusunu izləyə bilərsiniz.');
  }catch(e){if(live.current&&epoch===generation.current)setError(cabinetError(e,'Müraciət göndərilmədi. Statusu yeniləyib təkrar yoxlayın.'));}
  finally{if(live.current&&epoch===generation.current){lock.current=false;setBusy(false);}}
 };
 const captureRegistrationLocation=async()=>{const epoch=generation.current;try{await guard(epoch);const perm=await Location.requestForegroundPermissionsAsync();if(perm.status!=='granted')throw Error('permission');const fix=await Location.getCurrentPositionAsync({accuracy:Location.Accuracy.Balanced});await guard(epoch);setRegistrationFix({latitude:fix.coords.latitude,longitude:fix.coords.longitude});setNotice('İlkin lokasiya qeyd edildi.');}catch{if(live.current){setRegistrationFix(null);setError('Lokasiya alınmadı. GPS icazəsini yoxlayın.');}}};
 const names:Record<typeof fields[number],string>={name:'Ad və soyad',phone:'Telefon (+994)',fin:'FIN kodu',experience:'İş təcrübəsi',sector:form.role?SERVICE_ROLES[form.role].sector:'Xidmət istiqaməti',region:'Şəhər / rayon',address:'İş ünvanı'};
 const canRegister=loaded&&profile?.is_active===true&&['customer','mechanic','tow','cargo'].includes(profile.role);
 const approved=eligible(profile,row),blocked=application?.status==='pending'||(!approved&&!canSubmit(row));
 const showForm=canRegister&&isRole(form.role)&&!blocked&&!(approved&&row?.requested_role===form.role);
 return <View style={{gap:12}}>
  {(Object.keys(REGISTRATION_CHOICES) as Role[]).map(role=><Pressable key={role} accessibilityRole="button" accessibilityLabel={REGISTRATION_CHOICES[role].title} accessibilityState={{selected:form.role===role,disabled:!canRegister||busy}} disabled={!canRegister||busy} onPress={()=>{if(form.role!==role){setForm(v=>({...v,role,sector:''}));setExtra(v=>({...v,vehicle_make:'',vehicle_model:'',vehicle_plate:'',vehicle_year:''}));setVehicleDoc(null);setVehiclePhoto(null);}}} style={[s.card,canRegister&&form.role===role&&s.selected,!canRegister&&{opacity:.7}]}><Text style={s.title}>{REGISTRATION_CHOICES[role].title}</Text><Text style={s.help}>{REGISTRATION_CHOICES[role].subtitle}</Text>{approved&&row?.requested_role===role&&<Text style={s.status}>Təsdiqlənib · aktiv xidmət</Text>}{application?.requested_role===role&&application.status!=='approved'&&<Text style={s.help}>{application.status==='pending'?'Rəsmi yoxlama gözlənilir':'İmtina edilib'}</Text>}</Pressable>)}
  <Button label="Statusu yenilə" disabled={busy} onPress={()=>void refresh()}/>
  {loaded&&!canRegister&&<Text style={s.help}>Bu hesab peşəkar qeydiyyat üçün aktiv və uyğun olmalıdır.</Text>}
  {isRole(form.role)&&approved&&row?.requested_role===form.role&&<Text style={s.status}>Bu xidmət üzrə qeydiyyatınız təsdiqlənib.</Text>}
  {isRole(form.role)&&blocked&&!(approved&&row?.requested_role===form.role)&&<Text style={s.help}>Rəsmi sənəd yoxlaması gözlənilir. Cari xidmət rolunuz dəyişməyib.</Text>}
  {isRole(form.role)&&application?.requested_role===form.role&&application.status==='rejected'&&<Text style={s.error}>İmtina səbəbi: {application.reason}</Text>}
  {isRole(form.role)&&row?.requested_role===form.role&&row.kyc_status==='rejected'&&<Text style={s.error}>İmtina səbəbi: {row.rejection_reason}</Text>}
  {showForm&&isRole(form.role)&&<View style={s.card}>
   {approved&&<Text style={s.help}>Yeni xidmət təsdiqləndikdən sonra əvvəlki xidmət rolunuz əvəz ediləcək.</Text>}
   <Text style={s.title}>{REGISTRATION_CHOICES[form.role].title}</Text>
   {fields.map(k=><View key={k} style={{gap:5}}><Text style={s.help}>{names[k]}</Text><TextInput editable={!busy} style={s.input} value={form[k]} onChangeText={v=>setForm(old=>({...old,[k]:v}))} maxLength={k==='fin'?7:k==='phone'?20:200} autoCapitalize={k==='fin'?'characters':'sentences'} keyboardType={k==='phone'?'phone-pad':'default'}/></View>)}
   {(['voen','about',...(['tow','cargo'].includes(form.role)?['vehicle_make','vehicle_model','vehicle_plate','vehicle_year']:[])] as (keyof typeof extra)[]).map(k=><View key={k} style={{gap:5}}><Text style={s.help}>{{voen:'VÖEN (varsa)',about:'Özünüz haqqında',vehicle_make:'Avtomobilin markası',vehicle_model:'Model',vehicle_plate:'Dövlət qeydiyyat nişanı',vehicle_year:'Buraxılış ili'}[k]}</Text><TextInput editable={!busy} value={extra[k]} onChangeText={v=>setExtra(old=>({...old,[k]:v}))} style={s.input} maxLength={k==='voen'?10:k==='about'?500:k==='vehicle_year'?4:60} keyboardType={k==='voen'||k==='vehicle_year'?'number-pad':'default'}/></View>)}
   <Button label={registrationFix?'Lokasiya qeyd edilib · yenilə':'Cari lokasiyanı qeyd et'} disabled={busy} onPress={()=>void captureRegistrationLocation()}/>
   <Text style={s.help}>İlkin GPS koordinatları yalnız qeydiyyat və yoxlama üçün saxlanılır.</Text>
   <Button label={file?'Şəkil seçilib · dəyiş':'Şəxsiyyət vəsiqəsinin şəklini seç'} disabled={busy} onPress={()=>void choose(setFile)}/>
   <Text style={s.help}>Yalnız KYC yoxlaması üçün, ictimai profildə göstərilmir. JPEG, PNG, WebP; maksimum 10 MB.</Text>
   {['tow','cargo'].includes(form.role)&&<><Button label={vehicleDoc?'Qeydiyyat şəhadətnaməsi seçilib · dəyiş':'Avtomobilin qeydiyyat şəhadətnaməsini seç'} disabled={busy} onPress={()=>void choose(setVehicleDoc)}/><Button label={vehiclePhoto?'Avtomobil şəkli seçilib · dəyiş':'Avtomobilin şəklini seç'} disabled={busy} onPress={()=>void choose(setVehiclePhoto)}/></>}
   <Button label={busy?'Göndərilir…':'Müraciəti göndər'} primary disabled={busy} onPress={()=>void submit()}/>
  </View>}
  {!!error&&<Text accessibilityRole="alert" style={s.error}>{error}</Text>}
  {!!notice&&<Text accessibilityLiveRegion="polite" style={s.help}>{notice}</Text>}
 </View>;
}
export function ProfessionalAvailability({client,owner,visible}:{client:SupabaseClient;owner:string;visible:boolean}){
 const [role,setRole]=useState<Role|null>(null),[online,setOnline]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 const live=useRef(true),lock=useRef(false),status=useRef(false),roleRef=useRef<Role|null>(null);
 const guard=useCallback(async()=>{const a=await client.auth.getUser();if(!live.current||a.error||a.data.user?.id!==owner)throw Error('Hesab dəyişib.');},[client,owner]);
 const save=useCallback(async(active:boolean,r:Role)=>{await guard();const type=SERVICE_TYPES[r],q=active?await client.from('provider_services').upsert({provider_id:owner,service_type:type,is_active:true},{onConflict:'provider_id,service_type'}):await client.from('provider_services').update({is_active:false}).eq('provider_id',owner).eq('service_type',type);if(q.error)throw q.error;},[client,owner,guard]);
 const gps=useCallback(async(request:boolean)=>{await guard();if(AppState.currentState!=='active')throw Error('GPS yalnız aktiv tətbiqdə işləyir.');const perm=request?await Location.requestForegroundPermissionsAsync():await Location.getForegroundPermissionsAsync();if(perm.status!=='granted')throw Error('GPS icazəsi yoxdur.');const fix=await Location.getCurrentPositionAsync({accuracy:Location.Accuracy.Balanced});await guard();if(AppState.currentState!=='active')throw Error('GPS yalnız aktiv tətbiqdə işləyir.');await updateProviderLocation(client,fix.coords.latitude,fix.coords.longitude);await guard();},[client,guard]);
 useEffect(()=>{live.current=true;let initialized=false;const boot=async()=>{try{await guard();const [p,k]=await Promise.all([client.from('profiles').select('role,is_active').eq('id',owner).maybeSingle(),client.from('provider_profiles').select('requested_role,kyc_status').eq('user_id',owner).maybeSingle()]);await guard();if(p.error||k.error||p.data?.is_active!==true||k.data?.kyc_status!=='approved'||!isRole(k.data.requested_role)||p.data.role!==k.data.requested_role)return;const r=k.data.requested_role;roleRef.current=r;setRole(r);const q=await client.from('provider_services').select('is_active').eq('provider_id',owner).eq('service_type',SERVICE_TYPES[r]).maybeSingle();await guard();if(q.error)throw q.error;if(q.data?.is_active){try{await gps(false);status.current=true;setOnline(true);}catch{await save(false,r);setNotice('GPS aktiv deyil. Online statusunu yenidən seçin.');}}}catch{if(live.current)setNotice('Xidmət statusu hazırda yoxlanılmadı.');}finally{initialized=true;}};void boot();
 const tick=async()=>{const r=roleRef.current;if(!initialized||!status.current||!r||lock.current)return;lock.current=true;try{const q=await client.from('provider_services').select('is_active').eq('provider_id',owner).eq('service_type',SERVICE_TYPES[r]).maybeSingle();await guard();if(q.error||q.data?.is_active!==true){status.current=false;setOnline(false);return;}await gps(false);}catch{try{await save(false,r);}catch{}status.current=false;if(live.current){setOnline(false);setNotice('GPS yenilənmədi. Online statusunu yenidən seçin.');}}finally{lock.current=false;}};
 const timer=setInterval(()=>void tick(),60000);const app=AppState.addEventListener('change',state=>{if(state==='active'){void tick();return;}const r=roleRef.current;if(status.current&&r){status.current=false;setOnline(false);void save(false,r).catch(()=>{});}});const auth=client.auth.onAuthStateChange((event,session)=>{if(event==='SIGNED_OUT'||(event==='SIGNED_IN'&&session?.user.id!==owner)){status.current=false;roleRef.current=null;setRole(null);setOnline(false);}}).data.subscription;
 return()=>{const r=roleRef.current,wasOnline=status.current;live.current=false;status.current=false;clearInterval(timer);app.remove();auth.unsubscribe();if(wasOnline&&r)void client.auth.getUser().then(a=>{if(!a.error&&a.data.user?.id===owner)return client.from('provider_services').update({is_active:false}).eq('provider_id',owner).eq('service_type',SERVICE_TYPES[r]);}).catch(()=>{});};
 },[client,owner,guard,gps,save]);
 const toggle=async()=>{if(lock.current||!role)return;lock.current=true;setBusy(true);setNotice('');try{const next=!online;if(next)await gps(true);await save(next,role);status.current=next;setOnline(next);}catch{setNotice('Status dəyişmədi. GPS və internet icazəsini yoxlayın.');}finally{lock.current=false;setBusy(false);}};
 if(!visible||!role)return null;
 return <View style={s.card}><Text style={s.title}>{SERVICE_ROLES[role].title} · xidmət statusu</Text><Text style={s.status}>{online?'Online · yaxın sifarişlər qəbul edilir':'Offline · yeni sifarişlər dayandırılıb'}</Text><Text style={s.help}>Online olduqda GPS aktiv tətbiqdə avtomatik yenilənir.</Text><Button label={online?'Offline ol':'Online ol'} primary disabled={busy} onPress={()=>void toggle()}/>{!!notice&&<Text style={s.help}>{notice}</Text>}</View>;
}
const s=StyleSheet.create({card:{padding:16,borderWidth:1,borderColor:'#E8EBEF',borderRadius:14,backgroundColor:'#fff',gap:10},head:{flexDirection:'row',alignItems:'center',gap:10},title:{fontSize:17,fontWeight:'700',color:'#202A35',flexShrink:1},status:{fontSize:15,fontWeight:'700',color:'#176244'},help:{fontSize:13,color:'#626b76'},error:{fontSize:13,color:'#B42318'},button:{borderWidth:1,borderColor:'#D5DAE1',borderRadius:9,minHeight:44,padding:10,alignItems:'center',justifyContent:'center'},selected:{borderColor:'#176244',backgroundColor:'#EAF2ED'},primary:{backgroundColor:'#176244',borderColor:'#176244'},buttonText:{fontWeight:'600',color:'#202A35'},input:{borderWidth:1,borderColor:'#D5DAE1',borderRadius:9,minHeight:44,paddingHorizontal:12,color:'#202A35'}});
