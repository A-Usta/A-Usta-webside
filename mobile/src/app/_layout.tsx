import 'react-native-gesture-handler';
import { Stack, usePathname, useRootNavigationState, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { BackHandler, Linking, Platform, ToastAndroid } from 'react-native';
import { useEffect, useRef } from 'react';
import { Pressable, Text, View } from '../lib/themed-native';
import { AppSettingsProvider, useAppTheme } from '../lib/app-settings';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createNotificationLaunchGate } from '../lib/notification-launch';
import { getSupabaseClient } from '../lib/supabase';
import { startPushRegistrationLifecycle } from '../lib/push-notifications';

export function ErrorBoundary({ retry }: { error: Error; retry: () => void }) {
  return <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: '#F4F6F8' }}>
    <Text accessibilityRole="header" style={{ color: '#202A35', fontSize: 18, fontWeight: '800', textAlign: 'center' }}>A-USTA açıla bilmədi</Text>
    <Text style={{ color: '#66717D', fontSize: 14, lineHeight: 21, textAlign: 'center', marginTop: 8 }}>Bağlantını yoxlayın və tətbiqi yenidən başladın.</Text>
    <Pressable accessibilityRole="button" onPress={retry} style={{ minHeight: 48, paddingHorizontal: 20, borderRadius: 10, backgroundColor: '#176244', justifyContent: 'center', marginTop: 18 }}>
      <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '700' }}>Yenidən cəhd et</Text>
    </Pressable>
  </View>;
}

function AppNavigation() {
  const { colorScheme } = useAppTheme();
  const pathname = usePathname();
  const router = useRouter();
  const lastHomeBackAt = useRef(0);
  const navigationReady = Boolean(useRootNavigationState()?.key);
  const routerRef = useRef(router);
  useEffect(() => { routerRef.current = router; }, [router]);
  const dark = colorScheme === 'dark';
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      // Let native stack screens and screen-level overlay handlers consume back first.
      const isHome = pathname === '/' || pathname === '/index';
      if (!isHome && router.canGoBack()) return false;
      if (!isHome) {
        router.replace('/(drawer)/(tabs)');
        return true;
      }
      const now = Date.now();
      if (now - lastHomeBackAt.current <= 2000) {
        lastHomeBackAt.current = 0;
        BackHandler.exitApp();
      } else {
        lastHomeBackAt.current = now;
        ToastAndroid.show('Çıxmaq üçün bir daha basın', ToastAndroid.SHORT);
      }
      return true;
    });
    return () => subscription.remove();
  }, [pathname, router]);
  useEffect(() => {
    if (!navigationReady) return;
    let active = true;
    const gate = createNotificationLaunchGate(AsyncStorage, () => Notifications.clearLastNotificationResponseAsync(), Notifications.DEFAULT_ACTION_IDENTIFIER);
    const openResponse = (event: Notifications.NotificationResponse) => {
      const router = routerRef.current;
      const target = String(event.notification.request.content.data?.target_path || '');
      const message = target.match(/^\/messages\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i);
      const order = target.match(/^\/orders\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i);
      const maintenance = target.match(/^\/maintenance\?vehicle_id=([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})&reminder_id=([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i);
      const chargingReservation = target.match(/^\/charging\?reservation_id=([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i);
      const rentalBooking = target.match(/^\/rentals\?booking_id=([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i);
      if (message) router.push({ pathname: '/(drawer)/(tabs)/messages', params: { conversation_id: message[1] } });
      else if (order) router.push({ pathname: '/(drawer)/(tabs)/account', params: { order_id: order[1] } });
      else if (maintenance) router.push({ pathname: '/maintenance', params: { vehicle_id: maintenance[1], reminder_id: maintenance[2] } });
      else if (chargingReservation) router.push({ pathname: '/charging', params: { reservation_id: chargingReservation[1] } });
      else if (rentalBooking) router.push({ pathname: '/(drawer)/(tabs)/account', params: { rental_id: rentalBooking[1] } });
      else if (target === '/account') router.push('/(drawer)/(tabs)/account');
    };
    const consume = (event: Notifications.NotificationResponse | null, cold: boolean) => gate(event ? {
      id: event.notification.request.identifier, date: event.notification.date, action: event.actionIdentifier,
    } : null, cold, () => { if (event) openResponse(event); }, () => active);
    const response = Notifications.addNotificationResponseReceivedListener(event => { void consume(event, false).catch(() => {}); });
    void Notifications.getLastNotificationResponseAsync().then(event => consume(event, true)).catch(() => {});
    return () => { active = false; response.remove(); };
  }, [navigationReady]);
  return <>
    <StatusBar style={dark ? 'light' : 'dark'} />
    <Stack screenOptions={{
      headerBackTitle: 'Geri',
      headerTintColor: '#D92D20',
      headerStyle: { backgroundColor: dark ? '#151D26' : '#FFFFFF' },
      headerTitleStyle: { color: dark ? '#EDF2F6' : '#202A35' },
      contentStyle: { backgroundColor: dark ? '#0C1218' : '#F4F6F8' },
    }}>
      <Stack.Screen name="index" options={{ headerShown: false, animation: 'none' }} />
      <Stack.Screen name="(drawer)" options={{ headerShown: false, animation: 'none' }} />
      <Stack.Screen name="service/[key]" options={{ title: 'Xidmət' }} />
      <Stack.Screen name="locations" options={{ title: 'Yaxın məntəqələr' }} />
      <Stack.Screen name="charging" options={{ title: 'Elektrik doldurma' }} />
      <Stack.Screen name="category/[key]" options={{ headerShown: false }} />
      <Stack.Screen name="listing/[id]" options={{ title: 'Elan məlumatı' }} />
      <Stack.Screen name="listing/price-history" options={{ title: "Qiymət tarixçəsi" }} />
      <Stack.Screen name="maintenance" options={{ title: "Servis xatırlatmaları" }} />
      <Stack.Screen name="seller/[id]" options={{ title: 'Satıcı profili' }} />
      <Stack.Screen name="tools/customs" options={{ title: 'Gömrük kalkulyatoru' }} />
      <Stack.Screen name="tools/catalog" options={{ title: 'Avtokataloq' }} />
      <Stack.Screen name="tools/dealers" options={{ title: 'Dilerlər' }} />
      <Stack.Screen name="tools/most-viewed" options={{ title: 'Ən çox baxılanlar' }} />
      <Stack.Screen name="settings" options={{ headerShown: false }} />
      <Stack.Screen name="videos" options={{ headerShown: false }} />
    </Stack>
  </>;
}

async function applyOAuthCallback(url: string) {
  let callback: URL;
  try { callback = new URL(url); } catch { return; }
  if (callback.protocol !== 'austa:' || callback.hostname !== 'auth' || callback.pathname !== '/callback') return;
  const client = getSupabaseClient();
  if (!client) return;
  const code = callback.searchParams.get('code');
  if (code) {
    await client.auth.exchangeCodeForSession(code);
    return;
  }
  const tokens = new URLSearchParams(callback.hash.replace(/^#/, ''));
  const access_token = tokens.get('access_token');
  const refresh_token = tokens.get('refresh_token');
  if (access_token && refresh_token) await client.auth.setSession({ access_token, refresh_token });
}

export default function RootLayout() {
  useEffect(() => {
    const subscription = Linking.addEventListener('url', event => { void applyOAuthCallback(event.url); });
    void Linking.getInitialURL().then(url => { if (url) return applyOAuthCallback(url); }).catch(() => {});
    return () => subscription.remove();
  }, []);
  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) return;
    return startPushRegistrationLifecycle(client);
  }, []);
  return <SafeAreaProvider>
    <AppSettingsProvider><AppNavigation /></AppSettingsProvider>
  </SafeAreaProvider>;
}
