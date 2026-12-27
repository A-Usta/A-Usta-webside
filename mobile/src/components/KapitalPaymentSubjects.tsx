import {useCallback,useEffect,useRef,useState} from 'react';
import {Alert,StyleSheet} from 'react-native';
import {Pressable,Text,TextInput,View} from '../lib/themed-native';
import type {SupabaseClient} from '@supabase/supabase-js';
import * as Crypto from 'expo-crypto';
import {isKapitalTest,kapitalTestRequest,openKapitalTestCheckout,type KapitalSubjects} from '../lib/kapital-payments';

const css=StyleSheet.create({panel:{padding:14,gap:10,backgroundColor:'#fff',borderRadius:12},title:{fontSize:17,fontWeight:'800',color:'#202A35'},text:{color:'#465361',fontSize:14},input:{borderWidth:1,borderColor:'#C5CBD0',padding:10,borderRadius:8,color:'#202A35'},button:{padding:10,borderRadius:8,borderWidth:1,borderColor:'#176244'},btnText:{color:'#176244',fontWeight:'700'},row:{flexDirection:'row',flexWrap:'wrap',gap:8}});
function Action({label,disabled,action}:{label:string;disabled:boolean;action:()=>void}){return <Pressable accessibilityRole="button" disabled={disabled} onPress={action} style={[css.button,disabled&&{opacity:.5}]}><Text style={css.btnText}>{label}</Text></Pressable>}
function minor(raw:string){const value=raw.trim().replace(',','.');const n=/^\d{1,7}(\.\d{1,2})?$/.test(value)?Math.round(Number(value)*100):0;if(n<1||n>100000000)throw new Error('Düzgün AZN məbləği daxil edin.');return n;}

export function KapitalPaymentSubjects({client}:{client:SupabaseClient}){
 const [data,setData]=useState<KapitalSubjects|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[placement,setPlacement]=useState('top'),[days,setDays]=useState('7'),[description,setDescription]=useState(''),[kind,setKind]=useState<'ad'|'charging_session'>('ad'),[subject,setSubject]=useState(''),[amount,setAmount]=useState(''),[reference,setReference]=useState('');
 const request=useRef({signature:'',id:''}),running=useRef(false);
 const reload=useCallback(async()=>{setData(await kapitalTestRequest<KapitalSubjects>(client,'test-subjects'));},[client]);
 useEffect(()=>{let active=true;if(isKapitalTest())void kapitalTestRequest<KapitalSubjects>(client,'test-subjects').then(value=>{if(active)setData(value);},e=>{if(active)setMessage(e.message);});return()=>{active=false;};},[client]);
 const run=async(fn:()=>Promise<void>)=>{if(running.current)return;running.current=true;setBusy(true);setMessage('');try{await fn();}catch(e){setMessage(e instanceof Error?e.message:'TEST əməliyyatı tamamlanmadı.');}finally{running.current=false;setBusy(false);}};
 if(!isKapitalTest())return null;
 return <View style={css.panel}><Text style={css.title}>Xidmətlər, elektrik şarjı və reklam · TEST</Text><Text style={css.text}>Yalnız TEST kartı. Real balans, sifariş və reklam statusu dəyişmir.</Text>{message!==''&&<Text accessibilityRole="alert" style={css.text}>{message}</Text>}
 <Action label="Ödənişləri yenilə" disabled={busy} action={()=>void run(reload)}/>
 {data?.payable.map(row=><View style={css.panel} key={row.subject_id}><Text style={css.title}>{row.kind==='ad'?'Reklam · '+row.description:row.description}</Text><Text style={css.text}>{(row.amount_minor/100).toFixed(2)} AZN · {row.subject_id}</Text>{row.state==='paid'?<Text style={css.text}>TEST ödənişi təsdiqlənib.</Text>:(!row.state||row.state==='pending')&&<Action label="Kapital Bank TEST ödənişi" disabled={busy} action={()=>void run(()=>openKapitalTestCheckout(client,row.kind,row.subject_id,undefined,row.amount_minor))}/>}
 {row.receipt_id&&<Action label="Bank statusunu yoxla" disabled={busy} action={()=>void run(async()=>{const r=await kapitalTestRequest<{state:string}>(client,'test-status/'+row.receipt_id);setMessage(r.state==='paid'?'TEST ödənişi təsdiqləndi.':r.state==='failed'?'Bank TEST ödənişi uğursuzdur.':'Bank nəticəsi gözlənilir.');await reload();})}/>}</View>)}
 {data&&data.payable.length===0&&<Text style={css.text}>Hazırda təsdiqlənmiş ödəniş yoxdur.</Text>}
 <Text style={css.title}>Reklam yerləşdir</Text>
 <View style={css.row}>{[['top','Yuxarı banner'],['left','Sol banner'],['right','Sağ banner']].map(([value,label])=><Action key={value} label={(placement===value?'✓ ':'')+label} disabled={busy} action={()=>setPlacement(value)}/>)}</View>
 <TextInput style={css.input} accessibilityLabel="Gün sayı" placeholder="Gün sayı (1–90)" value={days} onChangeText={setDays} keyboardType="number-pad"/>
 <TextInput style={css.input} accessibilityLabel="Reklam haqqında məlumat" placeholder="Reklam haqqında məlumat" value={description} onChangeText={setDescription} multiline maxLength={1000}/>
 <Action label="Qiymət təklifi istə (TEST)" disabled={busy} action={()=>void run(async()=>{const payload={placement,days:Number(days),description:description.trim()};if(payload.description.length<3||!Number.isInteger(payload.days)||payload.days<1||payload.days>90)throw new Error('Reklam məlumatını və gün sayını düzgün daxil edin.');const signature=JSON.stringify(payload);if(request.current.signature!==signature)request.current={signature,id:Crypto.randomUUID()};await kapitalTestRequest(client,'test-ad-request',{...payload,request_id:request.current.id});setMessage('Müraciət qeydə alındı. Təsdiqlənmiş qiymət burada görünəcək.');await reload();})}/>
 {data?.ad_requests.filter(q=>q.amount_minor===null).map(q=><Text style={css.text} key={q.id}>Reklam: {q.description} · {q.days} gün · qiymət təklifi gözlənilir.</Text>)}
 {data?.admin&&<><Text style={css.title}>TEST qiymət təsdiqi · administrator</Text>{data.ad_queue.map(q=><Action key={q.id} label={q.description+' · '+q.days+' gün · '+q.placement} disabled={busy} action={()=>{setKind('ad');setSubject(q.id);}}/>)}<Action label="Yoxlanmış şarj hesabı" disabled={busy} action={()=>{setKind('charging_session');setSubject('');}}/><Text style={css.text}>{kind==='ad'?'Reklam müraciətinin ID-si':'Tamamlanmış rezervasiyanın ID-si'}</Text><TextInput style={css.input} value={subject} onChangeText={setSubject} accessibilityLabel="Sorğu ID-si"/><TextInput style={css.input} value={amount} onChangeText={setAmount} accessibilityLabel="Təsdiqlənmiş AZN" placeholder="Təsdiqlənmiş AZN" keyboardType="decimal-pad"/><TextInput style={css.input} value={reference} onChangeText={setReference} accessibilityLabel="Yoxlanmış sənədin istinadı" placeholder="Yoxlanmış sənədin istinadı"/><Action label="TEST qiymətini təsdiqlə" disabled={busy} action={()=>Alert.alert('Qiyməti təsdiqlə','Məbləğ yoxlanmış təklifə və ya faktiki şarj hesabına uyğundur?',[{text:'Ləğv et',style:'cancel'},{text:'Təsdiqlə',onPress:()=>void run(async()=>{await kapitalTestRequest(client,'test-quote',{kind,subject_id:subject.trim(),amount_minor:minor(amount),reference:reference.trim()});setSubject('');setAmount('');setReference('');await reload();})}])}/></>}
 </View>
}


type AccountReceipt={id:string;subject_id:string;kind:'card'|'wallet';state:string;amount_minor:number;created_at:string};
type TestAccount={test:boolean;balance_minor:number;cards:{id:string;brand:string;last4:string;exp_month:number;exp_year:number}[];receipts:AccountReceipt[]};
const states:Record<string,string>={creating:'Bank nəticəsi qeyri-müəyyəndir',pending:'Gözlənilir',paid:'Təsdiqlənib',failed:'Uğursuz'};
export function KapitalAccountPayment({client,kind}:{client:SupabaseClient;kind:'wallet'|'card'}){
 const [data,setData]=useState<TestAccount|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[amount,setAmount]=useState('1.00');
 const running=useRef(false),request=useRef({id:'',minor:0});
 const load=useCallback(async()=>{const value=await kapitalTestRequest<TestAccount>(client,'test-account');if(value.test!==true)throw new Error('TEST hesabı təsdiqlənmədi.');setData(value);return value;},[client]);
 useEffect(()=>{let active=true;if(isKapitalTest())void kapitalTestRequest<TestAccount>(client,'test-account').then(v=>{if(active&&v.test===true)setData(v);},e=>{if(active)setMessage(e.message);});return()=>{active=false;};},[client]);
 const run=async(fn:()=>Promise<void>)=>{if(running.current)return;running.current=true;setBusy(true);setMessage('');try{await fn();}catch(e){setMessage(e instanceof Error?e.message:'TEST əməliyyatı tamamlanmadı.');}finally{running.current=false;setBusy(false);}};
 const checkout=async(n:number,id:string)=>{await openKapitalTestCheckout(client,kind,id,kind==='wallet'?n:undefined,n);const current=await load();if(current.receipts.some(r=>r.subject_id===id&&['paid','failed'].includes(r.state)))request.current={id:'',minor:0};};
 if(!isKapitalTest())return null;
 return <View style={css.panel}><Text style={css.title}>{kind==='card'?'Kartlarım · TEST':'Şəxsi balans · TEST'}</Text><Text style={css.text}>Yalnız TEST kartı. Real balans dəyişmir.</Text>
 {kind==='wallet'?<><Text style={css.title}>{data?(data.balance_minor/100).toFixed(2)+' AZN · TEST':'TEST balansı yoxlanılır'}</Text><TextInput accessibilityLabel="TEST məbləği AZN" style={css.input} keyboardType="decimal-pad" value={amount} onChangeText={setAmount}/></>:<>{data?.cards.map(c=><Text style={css.text} key={c.id}>{c.brand} •••• {c.last4} · {String(c.exp_month).padStart(2,'0')}/{c.exp_year}</Text>)}{data?.cards.length===0&&<Text style={css.text}>Saxlanmış TEST kartı yoxdur.</Text>}</>}
 {message!==''&&<Text accessibilityRole="alert" style={css.text}>{message}</Text>}
 <Action label={kind==='card'?'Kart əlavə et · 1 AZN TEST':'Balansı artır (TEST)'} disabled={busy||!data} action={()=>void run(async()=>{if(data?.receipts.some(r=>r.kind===kind&&['creating','pending'].includes(r.state)))throw new Error('Əvvəlki TEST əməliyyatının statusunu yoxlayın və ya ödənişə davam edin.');const n=kind==='card'?100:minor(amount);if(n<100)throw new Error('Minimum 1 AZN.');if(data?.receipts.some(r=>r.subject_id===request.current.id&&['paid','failed'].includes(r.state)))request.current={id:'',minor:0};if(!request.current.id||request.current.minor!==n)request.current={id:Crypto.randomUUID(),minor:n};await checkout(n,request.current.id);})}/>
 <Action label="Yenilə" disabled={busy} action={()=>void run(async()=>{await load();})}/>
 {data?.receipts.filter(r=>r.kind===kind).map(r=><View key={r.id} style={css.panel}><Text style={css.text}>{(r.amount_minor/100).toFixed(2)} AZN · {states[r.state]||'Naməlum'} · {new Date(r.created_at).toLocaleString('az-AZ')}</Text>
 {r.state==='pending'&&<Action label="Ödənişə davam et" disabled={busy} action={()=>void run(()=>checkout(r.amount_minor,r.subject_id))}/>}
 {r.state!=='failed'&&<Action label="Bank statusunu yoxla" disabled={busy} action={()=>void run(async()=>{const status=await kapitalTestRequest<{state:string;card_saved?:boolean}>(client,'test-status/'+r.id);setMessage(status.state==='paid'?(kind==='card'&&!status.card_saved?'TEST ödənişi təsdiqlənib, kart tokeni qaytarılmayıb.':'Bank TEST əməliyyatını təsdiqlədi.'):states[status.state]||'Bank nəticəsi gözlənilir.');await load();if(['paid','failed'].includes(status.state))request.current={id:'',minor:0};})}/>}</View>)}
 </View>;
}
