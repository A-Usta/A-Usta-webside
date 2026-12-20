import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import Constants from 'expo-constants';
import * as Location from 'expo-location';
import type { SupabaseClient } from '@supabase/supabase-js';

type Point = {latitude:number; longitude:number; accuracy?:number|null; updated_at?:string; fresh_for_ms?:number};
type Tracking = {role:'customer'|'provider'; status:string; stage:string; pickup:Point|null; customer:Point|null; provider:Point|null; receivedAt?:number};
const valid = (p:Point|null|undefined): p is Point => !!p&&Number.isFinite(p.latitude)&&Number.isFinite(p.longitude)&&Math.abs(p.latitude)<=90&&Math.abs(p.longitude)<=180;
const stages:Record<string,string>={accepted:'Sifariş qəbul edildi',en_route:'Yoldadır',arrived:'Ünvana çatdı',service_started:'Xidmət davam edir'};
const css=StyleSheet.create({
  sheet:{flex:1,backgroundColor:'#fff'},content:{padding:18,paddingTop:50,gap:12},head:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},
  title:{fontSize:19,fontWeight:'800',color:'#182535',flex:1},text:{fontSize:14,color:'#24364a'},hint:{fontSize:12,color:'#58687a'},map:{height:300,borderRadius:12,overflow:'hidden'},
  button:{padding:12,borderRadius:10,backgroundColor:'#edf3f9',borderWidth:1,borderColor:'#d8e1eb',alignItems:'center'},buttonText:{fontWeight:'700',color:'#184d83'},
  disabled:{opacity:.45}
});
function Button({title,onPress,disabled=false}:{title:string;onPress:()=>void;disabled?:boolean}){
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[css.button,disabled&&css.disabled]}><Text style={css.buttonText}>{title}</Text></Pressable>;
}
class MapBoundary extends Component<{children:ReactNode},{failed:boolean}>{
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  render(){return this.state.failed?<Text style={css.hint}>Xəritə açıla bilmədi. Naviqasiya keçidi mövcuddur.</Text>:this.props.children;}
}
function OrderMap({customer,provider,pickup}:{customer:Point|null;provider:Point|null;pickup:Point|null}){
  const from=valid(customer)?customer:valid(pickup)?pickup:null,to=valid(provider)?provider:null;
  if(!from&&!to)return <Text style={css.hint}>Hələ xəritədə göstəriləcək məkan yoxdur.</Text>;
  if(Platform.OS==='web'||(Platform.OS==='android'&&Constants.expoConfig?.extra?.googleMapsAndroidConfigured!==true))return <Text style={css.hint}>Xəritə konfiqurasiyası bu cihazda əlçatan deyil. Naviqasiya keçidindən istifadə edin.</Text>;
  let maps;
  try{
    // Load the map module only after an authorized order map is opened.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    maps=require('react-native-maps');
  }catch{return <Text style={css.hint}>Xəritə modulu əlçatan deyil.</Text>;}
  const MapView=maps.default, Marker=maps.Marker,Polyline=maps.Polyline;
  const a=from||to!, b=to||from!;
  const region={latitude:(a.latitude+b.latitude)/2,longitude:(a.longitude+b.longitude)/2,latitudeDelta:Math.max(.012,Math.abs(a.latitude-b.latitude)*1.7),longitudeDelta:Math.max(.012,Math.abs(a.longitude-b.longitude)*1.7)};
  return <MapBoundary><View style={css.map}><MapView style={{flex:1}} region={region}>
    {from&&<Marker coordinate={from} title={customer?'Müştəri · canlı məkan':'Sifariş ünvanı'} pinColor="#176244"/>}
    {to&&<Marker coordinate={to} title="Təminatçı · canlı məkan" pinColor="#2563eb"/>}
    {from&&to&&<Polyline coordinates={[from,to]} strokeColor="#2563eb" strokeWidth={3} lineDashPattern={[6,8]}/>}
  </MapView></View>{from&&to&&<Text style={css.hint}>Kəsik xətt düzxətli istiqamətdir, yol marşrutu deyil.</Text>}</MapBoundary>;
}

async function request(client:SupabaseClient,id:string,action:'read'|'share'|'stop',point?:Point):Promise<Tracking>{
  const sent=Date.now();
  const {data,error}=await client.rpc('austa_service_tracking',{p_order_id:id,p_action:action,...(point?{p_latitude:point.latitude,p_longitude:point.longitude,p_accuracy:point.accuracy??null}:{})});
  if(error)throw error;
  const result=data as Tracking;
  const elapsed=Date.now()-sent;
  for(const role of ['customer','provider'] as const){
    const point=result[role];
    if(!point)continue;
    const ttl=Math.min(90000,Number(point.fresh_for_ms))-elapsed;
    result[role]=ttl>0?{...point,fresh_for_ms:ttl}:null;
  }
  return {...result,receivedAt:Date.now()};
}
function TrackingPanel({client,orderId,onClose}:{client:SupabaseClient;orderId:string;onClose:()=>void}){
  const [state,setState]=useState<Tracking|null>(null),[message,setMessage]=useState('Sifariş yoxlanılır…'),[sharing,setSharing]=useState(false),[busy,setBusy]=useState(false);
  useEffect(()=>{
    if(!state)return;
    const timers:ReturnType<typeof setTimeout>[]=[];
    for(const role of ['customer','provider'] as const){
      const point=state[role];if(!point)continue;
      const ttl=Math.max(0,Number(point.fresh_for_ms)-(Date.now()-(state.receivedAt??0)));
      timers.push(setTimeout(()=>setState(current=>current===state?{...current,[role]:null}:current),ttl));
    }
    return()=>timers.forEach(clearTimeout);
  },[state]);
  const lifecycle=useRef<{alive:boolean; sharing:boolean; generation:number; pending:Promise<void>|null; timer:ReturnType<typeof setTimeout>|null; hadShare:boolean}>({alive:true,sharing:false,generation:0,pending:null,timer:null,hadShare:false});
  const run=useCallback(function poll(){
    const s=lifecycle.current;if(!s.alive||s.pending)return;
    const revision=s.generation;
    s.pending=(async()=>{
      try{
        let point:Point|undefined;
        if(s.sharing&&AppState.currentState==='active'){
          try{
            const p=await Location.getCurrentPositionAsync({accuracy:Location.Accuracy.High});
            if(!valid(p.coords)||!Number.isFinite(p.coords.accuracy)||p.coords.accuracy===null||p.coords.accuracy<0||p.coords.accuracy>10000||Date.now()-p.timestamp>30000)throw Error('GPS');
            point={latitude:p.coords.latitude,longitude:p.coords.longitude,accuracy:p.coords.accuracy??undefined};
          }catch{
            if(!s.alive||revision!==s.generation)return;
            s.sharing=false;setSharing(false);setMessage('Aktual GPS alınmadı. Məkan paylaşımı dayandırıldı.');
            await request(client,orderId,'stop').catch(()=>{});
          }
        }
        if(!s.alive||revision!==s.generation)return;
        if(AppState.currentState!=='active')point=undefined;
        const result=await request(client,orderId,s.sharing&&point?'share':'read',s.sharing?point:undefined);
        if(!s.alive||revision!==s.generation)return;
        setState(result);
        if(s.sharing&&point){s.hadShare=true;setMessage('Canlı məkanınız yalnız sifariş iştirakçısına paylaşılır.');}
        else if(!s.hadShare)setMessage('');
      }catch(error){
        if(!s.alive||revision!==s.generation)return;
        setState(null);
        const denied=(error as {code?:string})?.code==='42501';
        setMessage(denied?'Sifariş aktiv deyil və ya məkan icazəniz yoxdur.':'Canlı məkan əlçatan deyil. Yenidən yoxlanılır.');
        if(denied){s.sharing=false;setSharing(false);s.generation++;}
      }
    })();
    void s.pending.finally(()=>{
      s.pending=null;
      if(s.alive&&revision===s.generation)s.timer=setTimeout(poll,12000);
    });
  },[client,orderId]);
  useEffect(()=>{
    const s=lifecycle.current;s.alive=true;run();
    return()=>{
      s.alive=false;s.generation++;if(s.timer)clearTimeout(s.timer);
      if(s.hadShare||s.sharing){s.sharing=false;void Promise.resolve(s.pending).catch(()=>{}).then(()=>request(client,orderId,'stop')).catch(()=>{});}
    };
  },[client,orderId,run]);
  const toggle=async()=>{
    const s=lifecycle.current;if(!s.alive||busy)return;setBusy(true);
    try{
      if(s.sharing){
        s.sharing=false;s.generation++;setSharing(false);if(s.timer)clearTimeout(s.timer);
        await s.pending;const stopped=await request(client,orderId,'stop');
        if(s.alive){setState(stopped);setMessage('Məkan paylaşımı dayandırıldı.');run();}
      }else{
        const p=await Location.requestForegroundPermissionsAsync();if(!s.alive)return;
        if(p.status!=='granted'){setMessage('GPS icazəsi verilmədi.');return;}
        s.hadShare=true;s.sharing=true;setSharing(true);setMessage('GPS alınır…');
        if(s.timer)clearTimeout(s.timer);run();
      }
    }catch{if(s.alive){setMessage('Məkan əməliyyatı tamamlanmadı.');run();}}
    finally{if(s.alive)setBusy(false);}
  };
  const advanceStage=async()=>{
    if(!state||busy||state.role!=='provider')return;
    setBusy(true);
    try{
      const {error}=await client.rpc('austa_set_my_service_order_stage',{p_order_id:orderId,p_stage:state.stage==='en_route'?'arrived':'en_route'});
      if(error)throw error;
      if(lifecycle.current.alive){setState(current=>current?{...current,stage:state.stage==='en_route'?'arrived':'en_route'}:current);setMessage('Sifariş mərhələsi yeniləndi.');}
    }catch{if(lifecycle.current.alive)setMessage('Mərhələ yenilənmədi. Təkrar cəhd edin.');}
    finally{if(lifecycle.current.alive)setBusy(false);}
  };
  const target=state?.role==='provider'?(state.customer||state.pickup):state?.provider;
  return <ScrollView style={css.sheet} contentContainerStyle={css.content}>
    <View style={css.head}><Text style={css.title}>Canlı sifariş xəritəsi</Text><Button title="Bağla" onPress={onClose}/></View>
    {state&&<><Text style={css.text}>{stages[state.stage]||'Aktiv sifariş'}</Text><OrderMap customer={state.customer} provider={state.provider} pickup={state.pickup}/>
      <Text style={css.text}>{valid(state.customer)?'Müştəri · canlı məkan':valid(state.pickup)?'Müştəri · sifariş ünvanı (canlı deyil)':'Müştəri · məkan paylaşılmayıb'}</Text>
      <Text style={css.text}>{valid(state.provider)?'Təminatçı · canlı məkan':'Təminatçı · məkan paylaşılmayıb'}</Text></>}
    {!!message&&<Text accessibilityLiveRegion="polite" style={css.text}>{message}</Text>}
    {state?.role==='provider'&&state.status==='accepted'&&['accepted','en_route'].includes(state.stage)&&<Button title={state.stage==='en_route'?'Ünvana çatdım':'Yola çıxdım'} disabled={busy} onPress={()=>void advanceStage()}/>}
    <Button title={sharing?'Məkan paylaşımını dayandır':'Canlı məkanımı paylaş'} disabled={busy||(!state&&!sharing)} onPress={()=>void toggle()}/>
    <Text style={css.hint}>GPS yalnız bu pəncərə açıq və tətbiq ön planda olduqda paylaşılır. Sifariş bitdikdə və ya pəncərə bağlandıqda paylaşım dayanır.</Text>
    {valid(target)&&<><Button title="Google Maps-də yol marşrutu" onPress={()=>void Linking.openURL('https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(target.latitude+','+target.longitude)).catch(()=>setMessage('Naviqasiya açılmadı.'))}/><Text style={css.hint}>Bu keçidi seçdikdə təyinat koordinatı Google Maps-ə göndərilir.</Text></>}
  </ScrollView>;
}
export function ServiceTrackingButton({client,orderId}:{client:SupabaseClient;orderId:string}){
  const [open,setOpen]=useState(false);
  const close=useCallback(()=>setOpen(false),[]);
  useFocusEffect(useCallback(()=>close,[close]));
  useEffect(()=>{
    if(!open)return;
    const subscription=AppState.addEventListener('change',s=>{if(s==='background')close();});
    const auth=client.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT')close();}).data.subscription;
    return()=>{subscription.remove();auth.unsubscribe();};
  },[open,client,close]);
  return <><Button title="Canlı sifariş xəritəsi" onPress={()=>setOpen(true)}/>{open&&<Modal visible onRequestClose={close} animationType="slide"><TrackingPanel client={client} orderId={orderId} onClose={close}/></Modal>}</>;
}
