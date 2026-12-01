import { AppState, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { AndroidImportance, AndroidNotificationVisibility, IosAuthorizationStatus } from 'expo-notifications';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import type { SupabaseClient } from '@supabase/supabase-js';

const DEVICE_KEY = 'austa-push-device-id-v1';
const ORDER_SOUND = 'austa_order.wav';
const TEST_ENV = (process.env.EXPO_PUBLIC_APP_ENV || '').toLowerCase() === 'test';
const TRANSIENT_CODES = new Set(['fetch_error', 'network_error', 'PGRST000', 'PGRST002', 'PGRST003']);

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

type RegistrationStage = 'PUSH_PERMISSION_GRANTED' | 'FCM_TOKEN_SUCCESS' | 'EXPO_TOKEN_SUCCESS' | 'PUSH_DEVICE_REGISTER_SUCCESS' | 'PUSH_DEVICE_REGISTER_FAILED';
type RegistrationReason = 'unsupported' | 'permission_denied' | 'project_id_missing' | 'device_push_token_failed' | 'expo_token_failed' | 'device_id_failed' | 'network_error' | 'registration_rejected' | 'registration_failed';
type RegistrationResult = { enabled: true; reason: 'registered'; deviceId: string } | { enabled: false; reason: RegistrationReason | 'unsupported' };

function diagnostic(stage: RegistrationStage, code?: string) {
  if (!TEST_ENV) return;
  // Deliberately excludes tokens, user identifiers, JWTs, exception text, and RPC payloads.
  console.info(JSON.stringify({ event: 'push_registration_stage', stage, ...(code ? { code } : {}) }));
}

function safeErrorCode(error: unknown): string {
  const value = error as { code?: unknown; status?: unknown } | null;
  const code = typeof value?.code === 'string' ? value.code : '';
  if (/^[0-9A-Z]{5}$/.test(code) || /^PGRST\d{3}$/.test(code) || /^ERR_[A-Z0-9_]{1,12}$/.test(code)) return code;
  const status = Number(value?.status);
  if (Number.isInteger(status) && status >= 400 && status <= 599) return `http_${status}`;
  return 'unknown';
}

function isTransientError(error: unknown) {
  const value = error as { name?: unknown; message?: unknown } | null;
  const code = safeErrorCode(error);
  if (TRANSIENT_CODES.has(code) || code.startsWith('http_5')) return true;
  if (value?.name === 'AbortError' || value?.name === 'TimeoutError') return true;
  return typeof value?.message === 'string' && /network request failed|failed to fetch|timed? ?out|temporarily unavailable/i.test(value.message);
}

function failure(reason: RegistrationReason, error?: unknown): RegistrationResult {
  diagnostic('PUSH_DEVICE_REGISTER_FAILED', `${reason}:${safeErrorCode(error)}`);
  return { enabled: false, reason };
}

let channelsReady = false;
let channelSetup: Promise<void> | undefined;
async function configureChannels() {
  if (channelsReady || Platform.OS !== 'android') return;
  if (!channelSetup) {
    channelSetup = Promise.all([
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
    ]).then(() => { channelsReady = true; }).finally(() => { channelSetup = undefined; });
  }
  await channelSetup;
}

async function deviceId() {
  let id = await SecureStore.getItemAsync(DEVICE_KEY);
  if (!id) {
    // Hermes does not consistently expose crypto.randomUUID; Expo Crypto uses native secure randomness.
    id = Crypto.randomUUID();
    await SecureStore.setItemAsync(DEVICE_KEY, id);
  }
  return id;
}

async function registerOnce(client: SupabaseClient): Promise<RegistrationResult> {
  if (Platform.OS === 'web' || (Platform.OS !== 'ios' && Platform.OS !== 'android')) return { enabled: false, reason: 'unsupported' };
  try {
    await configureChannels();
  } catch (error) {
    return failure('registration_failed', error);
  }

  let granted = false;
  try {
    const permission = await Notifications.getPermissionsAsync();
    granted = permission.granted || permission.ios?.status === IosAuthorizationStatus.PROVISIONAL;
    if (!granted) {
      const requested = await Notifications.requestPermissionsAsync();
      granted = requested.granted || requested.ios?.status === IosAuthorizationStatus.PROVISIONAL;
    }
  } catch (error) {
    return failure('registration_failed', error);
  }
  if (!granted) return failure('permission_denied');
  diagnostic('PUSH_PERMISSION_GRANTED');

  const projectId = Constants.expoConfig?.extra?.eas?.projectId || Constants.easConfig?.projectId;
  if (!projectId) return failure('project_id_missing');

  try {
    const nativeToken = await Notifications.getDevicePushTokenAsync();
    if (Platform.OS === 'android' && nativeToken.type !== 'fcm') return failure('device_push_token_failed');
    if (Platform.OS === 'android') diagnostic('FCM_TOKEN_SUCCESS');
  } catch (error) {
    return failure('device_push_token_failed', error);
  }

  let expoToken: string;
  try {
    const tokenResult = await Notifications.getExpoPushTokenAsync({ projectId });
    expoToken = tokenResult.data;
    diagnostic('EXPO_TOKEN_SUCCESS');
  } catch (error) {
    return failure('expo_token_failed', error);
  }

  let id: string;
  try {
    id = await deviceId();
  } catch (error) {
    return failure('device_id_failed', error);
  }

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const registered = await client.rpc('austa_register_push_device', {
        p_token: expoToken,
        p_platform: Platform.OS,
        p_device_id: id,
      });
      if (registered.error) {
        if (attempt < 2 && isTransientError(registered.error)) {
          await new Promise(resolve => setTimeout(resolve, 750 * (2 ** attempt)));
          continue;
        }
        return failure(isTransientError(registered.error) ? 'network_error' : 'registration_rejected', registered.error);
      }
      diagnostic('PUSH_DEVICE_REGISTER_SUCCESS');
      return { enabled: true, reason: 'registered', deviceId: id };
    } catch (error) {
      if (attempt < 2 && isTransientError(error)) {
        await new Promise(resolve => setTimeout(resolve, 750 * (2 ** attempt)));
        continue;
      }
      return failure(isTransientError(error) ? 'network_error' : 'registration_failed', error);
    }
  }
  return failure('network_error');
}

let registrationInFlight: Promise<RegistrationResult> | undefined;
export function registerPushDevice(client: SupabaseClient): Promise<RegistrationResult> {
  if (registrationInFlight) return registrationInFlight;
  registrationInFlight = registerOnce(client).finally(() => { registrationInFlight = undefined; });
  return registrationInFlight;
}

/** Mount once at app root so restored sessions and token rotations register outside the Account screen. */
export function startPushRegistrationLifecycle(client: SupabaseClient) {
  let active = true;
  let lastUserId: string | null = null;
  const registerCurrentSession = async () => {
    try {
      const { data, error } = await client.auth.getSession();
      if (!active || error || !data.session?.user) return;
      lastUserId = data.session.user.id;
      void registerPushDevice(client);
    } catch {
      // A later auth event or foreground transition retries without exposing session details.
    }
  };
  const authListener = client.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT' || !session?.user) {
      lastUserId = null;
      return;
    }
    if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
      lastUserId = session.user.id;
      // Defer network work outside Supabase's auth-state callback lock.
      setTimeout(() => { if (active) void registerPushDevice(client); }, 0);
    }
  });
  const appState = AppState.addEventListener('change', state => {
    if (state === 'active' && lastUserId) void registerCurrentSession();
  });
  const tokenListener = Notifications.addPushTokenListener(() => {
    if (active && lastUserId) void registerCurrentSession();
  });
  void registerCurrentSession();
  return () => {
    active = false;
    authListener.data.subscription.unsubscribe();
    appState.remove();
    tokenListener.remove();
  };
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
