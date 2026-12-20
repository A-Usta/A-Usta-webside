import 'react-native-url-polyfill/auto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';

const storage = {
  getItem: (key: string) => SecureStore.getItemAsync(key),
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  removeItem: (key: string) => SecureStore.deleteItemAsync(key),
};

let singleton: SupabaseClient | null | undefined;

export const TEST_SUPABASE_URL = 'https://xnhxneziasqthkhhntkv.supabase.co';
export const TEST_RENDER_API_URL = 'https://austa-v40-m7-test-api.onrender.com';
export function validSupabaseRuntime(url: string, key: string, appEnv = process.env.EXPO_PUBLIC_APP_ENV || ''): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' || !parsed.hostname.endsWith('.supabase.co')) return false;
    const claims = JSON.parse(atob(key.split('.')[1] || '')) as { ref?: string; role?: string; exp?: number };
    if (claims.role !== 'anon' || !Number.isFinite(claims.exp) || Number(claims.exp) * 1000 <= Date.now()) return false;
    if (appEnv.toLowerCase() === 'test') return url === TEST_SUPABASE_URL && claims.ref === 'xnhxneziasqthkhhntkv';
    if (claims.ref === 'xnhxneziasqthkhhntkv') return false;
    if (parsed.hostname === 'a-usta.supabase.co') {
      return (url === 'https://a-usta.supabase.co' || url === 'https://a-usta.supabase.co/')
        && claims.ref === 'yafpnqcoyvoclmxdlxxc';
    }
    return true;
  } catch {
    return false;
  }
}

/** Uses only the public anon key; privileged server credentials never belong in a client app. */
export function getSupabaseClient(): SupabaseClient | null {
  if (singleton !== undefined) return singleton;
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return (singleton = null);
  if (!validSupabaseRuntime(url, anonKey)) return (singleton = null);
  singleton = createClient(url, anonKey, {
    auth: {
      storage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });
  return singleton;
}
