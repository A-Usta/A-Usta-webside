import { useCallback, useEffect, useMemo, useState } from 'react';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Image, Linking, StyleSheet } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { File } from 'expo-file-system';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View, Feather } from '../lib/themed-native';
import { getSupabaseClient } from '../lib/supabase';
import { normalizeGmailForSignup } from '../lib/gmail-auth';
import { CHARGING_FEATURES, chargingBakuDateTime, chargingDaysRemaining, chargingPriceToMinor, chargingReservationRequestId, formatChargingPrice, loadChargingPlans, loadPublicChargingStations, type ChargingPlan, type ChargingStation } from '../lib/charging';

const GREEN = '#176244', RED = '#D92D20', INK = '#202A35', MUTED = '#7A8491', LINE = '#E8EBEF', BG = '#F4F6F8';
const CONNECTORS = ['CCS2', 'Type 2', 'CHAdeMO', 'GB/T', 'Type 1', 'Tesla', 'Other'];
const DAYS = ['Bazar ertəsi', 'Çərşənbə axşamı', 'Çərşənbə', 'Cümə axşamı', 'Cümə', 'Şənbə', 'Bazar'];
const uuid = () => chargingReservationRequestId();
type OperatorConnector = { id:string; connector_type:string; rated_power_kw:number; is_active:boolean; reservation_enabled:boolean };
type OperatorDevice = { id:string; station_id:string; device_name:string; max_power_kw:number; is_active:boolean; connectors:OperatorConnector[] };
type OperatorHour = { weekday:number; opens_at:string|null; closes_at:string|null; is_closed:boolean };
type OperatorStation = Pick<ChargingStation,'id'|'company_id'|'station_name'|'city'|'district'|'address'|'max_power_kw'|'price_per_kwh'|'contact_phone'|'supports_reservation'|'latitude'|'longitude'> & { moderation_status:string; temporarily_closed:boolean; moderation_reason:string|null; devices:OperatorDevice[]; opening_hours:OperatorHour[] };
const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: BG }, body: { padding: 14, paddingBottom: 34, gap: 12 },
  title: { color: INK, fontSize: 21, fontWeight: '900' }, subtitle: { color: MUTED, fontSize: 12, lineHeight: 18 },
  card: { backgroundColor: '#fff', borderColor: LINE, borderWidth: 1, borderRadius: 14, padding: 14, gap: 9 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 9 }, rowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  text: { color: INK, fontSize: 13