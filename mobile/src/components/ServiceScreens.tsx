import { Component, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Alert, Linking, Platform, StyleSheet } from 'react-native';
import { ActivityIndicator, Image, KeyboardAvoidingView, Pressable, RefreshControl, ScrollView, Switch, Text, TextInput, View, Feather } from '../lib/themed-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import Constants from 'expo-constants';
import * as ImagePicker from 'expo-image-picker';
import { File } from 'expo-file-system';
import * as Location from 'expo-location';
import type { Region } from 'react-native-maps';
import { getSupabaseClient } from '../lib/supabase';
import { normalizeGmailForSignup } from '../lib/gmail-auth';
import { userErrorMessage } from '../lib/user-error';
import { createServiceOrder, customerPriceAction, dispatchServiceOrder, loadCustomerOrders, loadProviderAssignments, newClientOrderId, ORDER_STATUSES, providerAction, providerPriceOffer, reconcileOrder, saveServiceWorkReport, searchGooglePlaces, ServiceApiError, type GooglePlaceResult, type OrderAnswer, type ServiceOrder, uploadProviderEvidence } from '../lib/service-orders';
import serviceQuestionnaire from '../data/service-questionnaire.json';

const GREEN='#176244', RED='#D92D20', INK='#202A35', MUTED='#7A8491', LINE='#E8EBEF', BG='#F4F6F8';
const API_CATEGORIES=['mechanic_service','tow_service','cargo_service'] as const;
const SERVICE_INFO={
  mechanic_service:{title:'Usta çağır',icon:'tool' as const,copy:'Usta və ya servis məntəqəsi üçün sifariş.'},
  tow_service:{title:'Evakuator',icon:'truck' as const,copy:'Götürülmə və təyinat nöqtəsi ilə yol yardımı sifarişi.'},
  cargo_service:{title:'Yükdaşıma',icon:'package' as const,copy:'Yük məlumatı və ünvanlarla daşıma sifarişi.'},
};
const cityOptions=[{name:'Bakı',area:'Bakı',lat:40.4093,lon:49.8671},{name:'Gəncə',area:'Gəncə',lat:40.6828,lon:46.3606},{name:'Naxçıvan',area:'Naxçıvan',lat:39.2089,lon:45.4122}];
const mechanicServices=Object.keys(serviceQuestionnaire.questions);
const serviceQuestions=(name:string)=>serviceQuestionnaire.questions[name as keyof typeof serviceQuestionnaire.questions]||[];
const serviceOptions=(label:string)=>serviceQuestionnaire.options[label as keyof typeof serviceQuestionnaire.options]||[];
const uid=()=>newClientOrderId();
const errorText=(e:unknown)=>userErrorMessage(e,'Əməliyyat tamamlanmadı.');
const clean=(s:string)=>s.trim();
const validNumber=(s:st