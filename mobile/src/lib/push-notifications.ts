import { AppState, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { AndroidImportance, AndroidNotificationVisibility, IosAuthorizationStatus } from 'expo-notifications';
import type { DevicePushToken } from 'expo-notifications';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import type { SupabaseClient } from '@supabase/supabase-js';

const DEVICE_KEY = 'austa-push-device-id-v1';
const ORDER_SOUND = 'austa_order.wav';
const TEST_ENV = (process.env.EXPO_PUBLIC_APP_ENV || '').toLowerCase() === 'test';
const MAX_REGISTRATION_ATTEMPTS = 5;
const RETRY_DELAYS_MS = [1_000, 2_000, 4_000, 8_000, 16_000];
const TRANSIENT_CODES = new Set([
  'fetch_error', 'network_error', 'PGRST000', 'PGRST002', 'PGRST003',
  'ERR_NOTIFICATIONS_NETWORK_ERROR', 'ERR_NOTIFICATIONS_SERVER_ERROR',
]);
const SAFE_EXPO_ERROR_CODES = new Set([
  'PGRST000', 'PGRST002', 'PGRST003', 'PGRST116', 'PGRST202', 'PGRST204', 'PGRST205',
  '42501', '22P02', '23503', '23505', '23514', '40001', '40P01',
  'ERR_NOTIFICATIONS_NO_EXPERIENCE_ID',
  'ERR_NOTIFICATIONS_NO_APPLICATION_ID',
  'ERR_NOTIFICATIONS_NETWORK_ERROR',
  'ERR_NOTIFICATIONS_SERVER_ERROR',
  'ERR_NOTIFICATIONS_PUSH_TOKEN_NOT_AVAILABLE',
  'ERR_NOTIFICATIONS_PERMISSION_DENIED',
  'ERR_UNAVAILABLE',
  'E_REGISTRATION_FAILED',
  'E_UNREGISTER_FOR_NOTIFICATIONS_FAILED',
]);

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

type RegistrationStage = 'PUSH_PERMISSION_GRANTED' | 'FCM_TOKEN_SUCCESS' | 'EXPO_TOKEN_SUCCESS' | 'PUSH_DEVICE_REGISTER_SUCCESS' | 'PUSH_DEVICE_REGISTER_FAILED';
type RegistrationReason = 'unsupported' | 'auth_session_missing' | 'permission_denied' | 'project_id_missing' | 'device_push_token_type_mismatch' | 'device_push_token_empty' | 'device_push_token_api_error' | 'expo_token_failed' | 'device_id_failed' | 'network_error' | 'registration_rejected' | 'registration_failed' | 'retry_limit_reached';
type RegistrationResult = { enabled: true; reason: 'registered' } | { enabled: false; reason: RegistrationReason };
type FailureState = { tokenKey: string; attempts: number; retryAt: number; result: RegistrationResult };

function diagnostic(stage: RegistrationStage, code?: string) {
  if (!TEST_ENV) return;
  // Deliberately excludes tokens, user/device identifiers, JWTs, exception text, and RPC payloads.
  console.info(JSON.stringify({ event: 'push_registration_stage', stage, ...(code ? { code } : {}) }));
}

function safeErrorCode(error: unknown): string {
  const value = error as { code?: unknown; status?: unknown } | null;
  const code = typeof value?.code === 'string' ? value.code : '';
  if (SAFE_EXPO_ERROR_CODES.has(code)) return code;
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

const successfulRegistrations = new Map<string, { token: string; result: RegistrationResult }>();
const failedRegistrations = new Map<string, FailureState>();
const registrationFlights = new Map<string, Promise<RegistrationResult>>();

function clearPushRegistrationState(userId?: string) {
  if (userId) {
    successfulRegistrations.delete(userId);
    failedRegistrations.delete(userId);
    return;
  }
  successfulRegistrations.clear();
  failedRegistrations.clear();
}

function tokenKey(token?: DevicePushToken) {
  return token ? `${token.type}:${typeof token.data === 'string' ? token.data : ''}` : 'native';
}

function backoffResult(userId: string, incomingToken?: DevicePushToken): RegistrationResult | null {
  const state = failedRegistrations.get(userId);
  if (!state) return null;
  if (incomingToken && state.tokenKey !== tokenKey(incomingToken)) {
    failedRegistrations.delete(userId);
    return null;
  }
  if (state.attempts >= MAX_REGISTRATION_ATTEMPTS) return { enabled: false, reason: 'retry_limit_reached' };
  if (Date.now() < state.retryAt) return state.result;
  return null;
}

function rememberFailure(userId: string, key: string, result: RegistrationResult) {
  const current = failedRegistrations.get(userId);
  const attempts = current?.tokenKey === key ? current.attempts + 1 : 1;
  const delay = RETRY_DELAYS_MS[Math.min(attempts - 1, RETRY_DELAYS_MS.length - 1)];
  failedRegistrations.set(userId, { tokenKey: key, attempts, retryAt: Date.now() + delay, result });
  return result;
}

async function registerOnce(client: SupabaseClient, userId: string, suppliedToken?: DevicePushToken): Promise<RegistrationResult> {
  if (Platform.OS === 'web' || (Platform.OS !== 'ios' && Platform.OS !== 'android')) return { enabled: false, reason: 'unsupported' };

  const cached = successfulRegistrations.get(userId);
  if (cached && (!suppliedToken || cached.token === tokenKey(suppliedToken))) return cached.result;

  try {
    await configureChannels();
  } catch (error) {
    return rememberFailure(userId, suppliedToken ? tokenKey(suppliedToken) : 'native', failure('registration_failed', error));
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
    return rememberFailure(userId, suppliedToken ? tokenKey(suppliedToken) : 'permission', failure('registration_failed', error));
  }
  if (!granted) return rememberFailure(userId, suppliedToken ? tokenKey(suppliedToken) : 'permission', failure('permission_denied'));
  diagnostic('PUSH_PERMISSION_GRANTED');

  const projectId = Constants.easConfig?.projectId || Constants.expoConfig?.extra?.eas?.projectId;
  if (!projectId) return rememberFailure(userId, suppliedToken ? tokenKey(suppliedToken) : 'project', failure('project_id_missing'));

  let nativeToken: DevicePushToken;
  try {
    // Expo Android contract returns { type: 'android', data: FCM token }.
    // Token listeners pass their token here; never query native token API from inside its listener.
    nativeToken = suppliedToken || await Notifications.getDevicePushTokenAsync();
  } catch (error) {
    return rememberFailure(userId, 'native', failure('device_push_token_api_error', error));
  }
  if (nativeToken.type !== Platform.OS) {
    return rememberFailure(userId, tokenKey(nativeToken), failure('device_push_token_type_mismatch'));
  }
  if (typeof nativeToken.data !== 'string' || nativeToken.data.trim().length === 0) {
    return rememberFailure(userId, tokenKey(nativeToken), failure('device_push_token_empty'));
  }
  nativeToken = { type: nativeToken.type, data: nativeToken.data.trim() } as DevicePushToken;
  const nativeKey = tokenKey(nativeToken);
  const existingSuccess = successfulRegistrations.get(userId);
  if (existingSuccess?.token === nativeKey) return existingSuccess.result;
  const cooldown = backoffResult(userId, nativeToken);
  if (cooldown) return cooldown;
  if (Platform.OS === 'android') diagnostic('FCM_TOKEN_SUCCESS');

  let expoToken: string;
  try {
    const tokenResult = await Notifications.getExpoPushTokenAsync({ projectId, devicePushToken: nativeToken });
    expoToken = tokenResult.data;
    if (typeof expoToken !== 'string' || expoToken.trim().length === 0) {
      return rememberFailure(userId, nativeKey, failure('expo_token_failed'));
    }
    diagnostic('EXPO_TOKEN_SUCCESS');
  } catch (error) {
    return rememberFailure(userId, nativeKey, failure('expo_token_failed', error));
  }

  let id: string;
  try {
    id = await deviceId();
  } catch (error) {
    return rememberFailure(userId, nativeKey, failure('device_id_failed', error));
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
        return rememberFailure(userId, nativeKey, failure(isTransientError(registered.error) ? 'network_error' : 'registration_rejected', registered.error));
      }
      const result: RegistrationResult = { enabled: true, reason: 'registered' };
      successfulRegistrations.set(userId, { token: nativeKey, result });
      failedRegistrations.delete(userId);
      diagnostic('PUSH_DEVICE_REGISTER_SUCCESS');
      return result;
    } catch (error) {
      if (attempt < 2 && isTransientError(error)) {
        await new Promise(resolve => setTimeout(resolve, 750 * (2 ** attempt)));
        continue;
      }
      return rememberFailure(userId, nativeKey, failure(isTransientError(error) ? 'network_error' : 'registration_failed', error));
    }
  }
  return rememberFailure(userId, nativeKey, failure('network_error'));
}

export function registerPushDevice(client: SupabaseClient, suppliedToken?: DevicePushToken): Promise<RegistrationResult> {
  if (Platform.OS === 'web' || (Platform.OS !== 'ios' && Platform.OS !== 'android')) {
    return Promise.resolve({ enabled: false, reason: 'unsupported' });
  }
  return (async () => {
    let userId: string;
    try {
      const session = await client.auth.getSession();
      if (session.error || !session.data.session?.user?.id) return failure('auth_session_missing', session.error);
      userId = session.data.session.user.id;
    } catch (error) {
      return failure('auth_session_missing', error);
    }

    const flight = registrationFlights.get(userId);
    if (flight) {
      if (!suppliedToken) return flight;
      return flight.then(() => registerPushDevice(client, suppliedToken));
    }
    const limited = backoffResult(userId, suppliedToken);
    if (limited) return limited;

    const task = registerOnce(client, userId, suppliedToken);
    const tracked = task.finally(() => {
      if (registrationFlights.get(userId) === tracked) registrationFlights.delete(userId);
    });
    registrationFlights.set(userId, tracked);
    return tracked;
  })();
}

/** Mount once at app root. Token events supply their payload; never re-fetch it from inside the listener. */
export function startPushRegistrationLifecycle(client: SupabaseClient) {
  let active = true;
  let activeUserId: string | null = null;
  let debounceTimer: ReturnType<typeof setTimeout> | undefined;
  let pendingToken: DevicePushToken | undefined;

  const scheduleRegistration = (nativeToken?: DevicePushToken) => {
    if (!active) return;
    if (nativeToken) pendingToken = nativeToken;
    if (debounceTimer) return;
    debounceTimer = setTimeout(() => {
      debounceTimer = undefined;
      const token = pendingToken;
      pendingToken = undefined;
      if (active && activeUserId) void registerPushDevice(client, token);
    }, 300);
  };

  const registerCurrentSession = async () => {
    try {
      const { data, error } = await client.auth.getSession();
      if (!active || error || !data.session?.user?.id) return;
      activeUserId = data.session.user.id;
      scheduleRegistration();
    } catch {
      // A later auth event or foreground transition retries without exposing session details.
    }
  };

  const authListener = client.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT' || !session?.user?.id) {
      if (event === 'SIGNED_OUT') {
        clearPushRegistrationState(activeUserId || undefined);
        activeUserId = null;
        pendingToken = undefined;
        if (debounceTimer) clearTimeout(debounceTimer);
        debounceTimer = undefined;
      }
      return;
    }
    if (event === 'SIGNED_IN' || event === 'INITIAL_SESSION') {
      const changedUser = activeUserId !== session.user.id;
      activeUserId = session.user.id;
      if (changedUser || event === 'SIGNED_IN') scheduleRegistration();
    }
  });
  const appState = AppState.addEventListener('change', state => {
    if (state === 'active' && activeUserId) scheduleRegistration();
  });
  const tokenListener = Notifications.addPushTokenListener((nativeToken) => {
    if (active && activeUserId) scheduleRegistration(nativeToken);
  });
  void registerCurrentSession();
  return () => {
    active = false;
    if (debounceTimer) clearTimeout(debounceTimer);
    pendingToken = undefined;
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
  clearPushRegistrationState();
}

export function notificationChannel(eventType?: string) {
  if (eventType === 'service_order_offered') return 'new_orders';
  if (eventType === 'listing_message') return 'messages';
  if (eventType === 'service_order_status') return 'order_updates';
  return 'system';
}

export const orderPushSound = ORDER_SOUND;
