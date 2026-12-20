import { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Text, ActivityIndicator } from '../../lib/themed-native';
import { getSupabaseClient } from '../../lib/supabase';

type Point={price:number|string;currency:string;changed_at:string;initial_known:boolean};
const money=(p:Point)=>new Intl.NumberFormat('az-AZ',{maximumFractionDigits:2}).format(Number(p.price))+' '+p.currency;
export default function PriceHistory(){
 const sb=useMemo(()=>getSupabaseClient(),[]),{id,source}=useLocalSearchParams<{id:string;source:string}>();
 const [rows,setRows]=useState<Point[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[retry,setRetry]=useState(0);
 useFocusEffect(useCallback(()=>{let active=true;setLoading(true);setError('');if(retry>0)setRows([]);void(async()=>{try{
  if(!sb||!id||!['vehicle','marketplace'].includes(source)||!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id))throw new Error('Elan məlumatı düzgün deyil.');
  const result=await sb.rpc('austa_get_listing_price_history',{p_source:source,p_listing_id:id});if(result.error)throw result.error;
  if(active)setRows(Array.isArray(result.data)?result.data:[]);
 }catch{if(active)setError('Qiymət tarixçəsi yüklənmədi. Yenidən yoxlayın.');}finally{if(active)setLoading(false);}})();return()=>{active=false;};},[sb,id,source,retry]));
 const points=rows.map((point,index)=>({point,previous:rows[index-1]})).reverse();
 return <View style={s.page}>{loading?<ActivityIndicator color="#D92D20" style={{margin:24}}/>:error?<View style={s.card}><Text>{error}</Text><Pressable onPress={()=>setRetry(x=>x+1)}><Text style={s.link}>Yenidən yoxla</Text></Pressable></View>:<FlatList contentContainerStyle={{padding:16,gap:10}} data={points} keyExtractor={(x,i)=>x.point.changed_at+'-'+i} ListHeaderComponent={<View style={s.card}><Text style={s.title}>Qiymət tarixçəsi</Text><Text>Elanın qeydə alınmış qiymət dəyişiklikləri</Text>{rows.length>0&&<><Text style={s.muted}>Son qeydə alınmış qiymət</Text><Text style={s.price}>{money(rows[rows.length-1])}</Text>{!rows.some(p=>p.initial_known)&&<Text style={s.muted}>İlkin qiymət qeydə alınmayıb.</Text>}</>}</View>} ListEmptyComponent={<View style={s.card}><Text>Bu elan üçün qiymət tarixçəsi yoxdur.</Text></View>} renderItem={({item:{point,previous}})=>{const delta=previous&&previous.currency===point.currency?Number(point.price)-Number(previous.price):null;return <View style={s.card}><Text style={s.muted}>{new Date(point.changed_at).toLocaleString('az-AZ',{timeZone:'Asia/Baku'})}</Text><Text style={s.price}>{money(point)}</Text><Text>{point.initial_known?'İlkin qiymət':previous?'Əvvəlki qiymət: '+money(previous):'İlk qeydə alınmış qiymət'}</Text>{delta!==null&&<Text style={{color:delta<0?'#176244':delta>0?'#D92D20':'#77818D',fontWeight:'700'}}>{delta<0?'Azalma':delta>0?'Artım':'Dəyişməyib'}: {Math.abs(delta).toLocaleString('az-AZ')} {point.currency}</Text>}</View>;}}/>}</View>
}
const s=StyleSheet.create({page:{flex:1,backgroundColor:'#F4F6F8'},card:{backgroundColor:'#fff',borderRadius:14,padding:16,gap:7,borderWidth:1,borderColor:'#E6E9ED'},title:{fontSize:21,fontWeight:'900'},price:{fontSize:22,fontWeight:'800'},muted:{fontSize:13,color:'#77818D'},link:{color:'#D92D20',fontWeight:'800'}});
