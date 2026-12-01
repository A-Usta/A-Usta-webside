import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { AndroidImportance, AndroidNotificationVisibility, IosAuthorizationStatus } from 'expo-notifications';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import type { SupabaseClient } from '@supabase/supabase-js';

const DEVICE_KEY = 'austa-push-device-id-v1';
const ORDER_SOUND = 'austa_order.wav';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

let configured = false;
async function configureChannels() {
  if (configured || Platform.OS !== 'android') return;
  configured = true;
  await Promise.all([
    Notifications.setNotificationChannelAsync('new_orders', {
      name: 'Yeni xidmət sifarişləri', importance: AndroidImportance.MAX,
      vibrationPattern: [0, 250, 150, 250], sound: ORDER_SOUND, lockscreenVisibility: AndroidNotificationVisibility.PRIVATE,
    }),
    Notifications.setNotificationChannelAsync('order_updates', {
      name: 'Sifariş statusları', importance: AndroidImportance.HIGH,
      sound: 'default', lockscreenVisibility: AndroidNotificationVisibility.PRIVATE,
    }),
    Notifications.setNotificationChannelAsync('messages', {
      name: 'Mesajlar', importance: AndroidImportance.HIGH,
      sound: 'default', lockscreenVisibility: AndroidNotificationVisibility.PRIVATE,
    }),
    Notifications.setNotificationChannelAsync('system', {
      name: 'A-USTA bildirişləri', importance: AndroidImportance.DEFAULT,
      sound: 'default', lockscreenVisibility: AndroidNotificationVisibility.PRIVATE,
    }),
  ]);
}

async function deviceId() {
  let id = await SecureStore.getItemAsync(DEVICE_KEY);
  if (!id) {
    id = globalThis.crypto?.randomUUID?.();
    if (!id) throw new Error('Cihaz üçün təhlükəsiz identifikator yaradıla bilmədi.');
    await SecureStore.setItemAsync(DEVICE_KEY, id);
  }
  return id;
}

export async function registerPushDevice(client: SupabaseClient) {
  if (Platform.OS === 'web' || (Platform.OS !== 'ios' && Platform.OS !== 'android')) return { enabled: false, reason: 'unsupported' as const };
  await configureChannels();
  const permission = await Notifications.getPermissionsAsync();
  let granted = permission.granted || permission.ios?.status === IosAuthorizationStatus.PROVISIONAL;
  if (!granted) granted = (await Notifications.requestPermissionsAsync()).granted;
  if (!granted) return { enabled: false, reason: 'permission_denied' as const };
  const projectId = Constants.expoConfig?.extra?.eas?.projectId;
  if (!projectId) return { enabled: false, reason: 'project_id_missing' as const };
  const tokenResult = await Notifications.getExpoPushTokenAsync({ projectId });
  const id = await deviceId();
  const registered = await client.rpc('austa_register_push_device', {
    p_token: tokenResult.data,
    p_platform: Platform.OS,
    p_device_id: id,
  });
  if (registered.error) throw registered.error;
  return { enabled: true, reason: 'registered' as const, deviceId: id };
}

export async function unregisterPushDevice(client: SupabaseClient) {
  const id = await SecureStore.getItemAsync(DEVICE_KEY);
  if (!id) return;
  const result = await client.rpc('austa_unregister_push_device', { p_device_id: id });
  if (result.error) throw result.error;
}

export function notificationChannel(eventType?: string) {
  if (eventType === 'service_order_offered') return 'new_orders';
  if (eventType === 'listing_message') return 'messages';
  if (eventType === 'service_order_status') return 'order_updates';
  return 'system';
}

export const orderPushSound = ORDER_SOUND;
