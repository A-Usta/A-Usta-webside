import type { SupabaseClient } from '@supabase/supabase-js';

export type ChargingPlan = {
  plan_code: 'START' | 'BUSINESS' | 'NETWORK';
  display_name: string;
  monthly_price_minor: number;
  min_stations: number;
  max_stations: number | null;
  trial_days: number;
  reservation_commission_bps: number;
  included_features: string[];
  is_active: boolean;
};

export type ChargingStation = {
  id: string;
  company_id: string;
  brand_name: string;
  logo_path: string | null;
  about: string;
  station_name: string;
  city: string;
  district: string;
  address: string;
  latitude: number;
  longitude: number;
  max_power_kw: number;
  price_per_kwh: number | null;
  price_currency: 'AZN';
  price_unit: 'AZN/kWh';
  contact_phone: string;
  supports_reservation: boolean;
  cancellation_policy: string;
  availability_label: 'temporarily_closed' | 'open_schedule_only';
  connectors: { id: string; device_id: string; connector_type: string; rated_power_kw: number; reservation_enabled: boolean }[];
  opening_hours: { weekday: number; opens_at: string | null; closes_at: string | null; is_closed: boolean }[];
  approved_image_paths: string[];
  approved_image_urls?: string[];
  logo_url?: string;
  approved_at: string;
};

export const CHARGING_FEATURES = [
  'Şirkət üçün şəxsi idarəetmə kabineti',
  'Məntəqələrin A-USTA xəritəsində və kataloqunda görünməsi',
  'Şəkillər və doldurma qiymətləri',
  'Doldurma cihazlarının idarə edilməsi',
  'Operator cədvəli üzrə vaxt rezervasiyası',
  'Müştəri və rezervasiya statistikası',
  'Məntəqə məlumatlarının redaktəsi',
] as const;

export async function loadChargingPlans(client: SupabaseClient): Promise<ChargingPlan[]> {
  const { data, error } = await client.from('charging_subscription_plans')
    .select('plan_code,display_name,monthly_price_minor,min_stations,max_stations,trial_days,reservation_commission_bps,included_features,is_active')
    .eq('is_active', true).order('min_stations', { ascending: true });
  if (error) throw error;
  return (data || []) as ChargingPlan[];
}

export function chargingPriceToMinor(value: string): number {
  const normalized = value.trim().replace(',', '.');
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) throw new Error('Qiyməti manat və qəpik formatında daxil edin (məsələn, 19.90).');
  const [manat, qəpik=''] = normalized.split('.');
  const minor = Number(manat) * 100 + Number((qəpik + '00').slice(0, 2));
  if (!Number.isSafeInteger(minor)) throw new Error('Qiymət diapazondan kənardadır.');
  return minor;
}

export async function loadPublicChargingStations(client: SupabaseClient): Promise<ChargingStation[]> {
  const { data, error } = await client.from('charging_public_stations').select('*')
    .order('city', { ascending: true }).order('station_name', { ascending: true }).limit(500);
  if (error) throw error;
  const rows = (data || []) as ChargingStation[];
  const imagePaths = [...new Set(rows.flatMap(station => station.approved_image_paths || []))];
  const logoPaths = [...new Set(rows.map(station => station.logo_path).filter((path): path is string => Boolean(path)))];
  const [images, logos] = await Promise.all([
    imagePaths.length ? client.storage.from('charging-public-media').createSignedUrls(imagePaths, 3600) : Promise.resolve({ data: [], error: null }),
    logoPaths.length ? client.storage.from('charging-company-documents').createSignedUrls(logoPaths, 3600) : Promise.resolve({ data: [], error: null }),
  ]);
  const imageByPath = new Map((images.data || []).filter(item => item.signedUrl).map(item => [item.path, item.signedUrl]));
  const logoByPath = new Map((logos.data || []).filter(item => item.signedUrl).map(item => [item.path, item.signedUrl]));
  return rows.map(station => ({
    ...station,
    logo_url: station.logo_path ? (logoByPath.get(station.logo_path) || undefined) : undefined,
    approved_image_urls: (station.approved_image_paths || []).map(path => imageByPath.get(path) || '').filter(Boolean),
  }));
}

export function formatChargingPrice(minor: number): string {
  return `${(minor / 100).toLocaleString('az-AZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} AZN / ay`;
}

export function chargingDaysRemaining(periodEnd: string, now = Date.now()): number {
  const end = Date.parse(periodEnd);
  return Number.isFinite(end) ? Math.max(0, Math.ceil((end - now) / 86_400_000)) : 0;
}

export function chargingPlanForStationCount(plans: ChargingPlan[], count: number): ChargingPlan | undefined {
  return plans.find(plan => count >= plan.min_stations && (plan.max_stations === null || count <= plan.max_stations));
}

export function chargingBakuDateTime(date: string, time: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) throw new Error('Tarix və saatı YYYY-MM-DD / SS:DD formatında daxil edin.');
  const parsed = new Date(`${date}T${time}:00+04:00`);
  if (!Number.isFinite(parsed.getTime())) throw new Error('Tarix və saat düzgün deyil.');
  return parsed.toISOString();
}

export function chargingReservationRequestId(): string {
  const cryptoApi = globalThis.crypto as Crypto | undefined;
  if (cryptoApi?.randomUUID) return cryptoApi.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, character => {
    const random = Math.floor(Math.random() * 16);
    return (character === 'x' ? random : (random & 3) | 8).toString(16);
  });
}
