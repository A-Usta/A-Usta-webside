import { CATEGORIES, OWNER_LISTING_SELECT, type Category, type CategoryKey, type Listing } from './marketplace';

type OwnedListingError = { key: CategoryKey; title: string; code?: string };
export type OwnedListingResult = { rows: Listing[]; errors: OwnedListingError[] };
export type OwnedListingFilter = 'all'|'active'|'vip'|'premium'|'expired'|'draft'|'inactive'|'pending'|'rejected';

function queryForCategory(client: any, ownerId: string, category: Category) {
  // The raw provider table is owner-only through restrictive RLS. The public
  // projection omits inactive/expired rows; never use it for account inventory.
  const table = category.source === 'service_provider' ? 'service_provider_listings' : category.table;
  let query = client.from(table).select(OWNER_LISTING_SELECT[category.source] as any).eq('owner_id', ownerId);
  if (category.source === 'vehicle') query = query.eq('listing_type', category.sourceValue);
  else if (category.source === 'marketplace') query = query.eq('category', category.sourceValue);
  else if (category.source === 'service_provider') {
    query = query.eq('provider_type', category.sourceValue === 'usta' ? 'usta' : 'service');
    if (category.key === 'service') query = query.or('details->>service_category.is.null,details->>service_category.not.in.(insurance,leasing,sober_driver)');
    else if (['insurance', 'leasing', 'sober_driver'].includes(category.key)) query = query.contains('details', { service_category: category.key });
  }
  return query.order('created_at', { ascending: false }).order('id', { ascending: false });
}

/**
 * Read each owned category independently. A stale or unavailable category
 * query must not hide the account's listings from the other categories.
 * All requests still use the signed-in user's owner_id and the table's RLS.
 */
export async function loadOwnedListings(client: any, ownerId: string): Promise<OwnedListingResult> {
  const outcomes = await Promise.all(CATEGORIES.map(async category => {
    try {
      const rows: Record<string, any>[] = [];
      for (let offset = 0; ; ) {
        const result = await queryForCategory(client, ownerId, category).range(offset, offset + 199);
        if (result.error || !Array.isArray(result.data)) return { category, result: { data: null, error: result.error || new Error('Elan siyahısı yüklənmədi.') } };
        rows.push(...result.data);
        if (!result.data.length) break;
        offset += result.data.length;
      }
      return { category, result: { data: rows, error: null } };
    } catch (error) {
      return { category, result: { data: null, error } };
    }
  }));

  const rows: Listing[] = [];
  const errors: OwnedListingError[] = [];
  for (const { category, result } of outcomes) {
    if (result.error) {
      const code = typeof result.error === 'object' && result.error && 'code' in result.error ? String((result.error as { code?: unknown }).code || '') : '';
      errors.push({ key: category.key, title: category.title, ...(code ? { code } : {}) });
      continue;
    }
    for (const row of (result.data || []) as Record<string, any>[]) {
      // Even if a faulty/mock API returns another owner's row, never render it.
      if (row.owner_id !== ownerId) continue;
      // Provider expiry is server-owned and its column is not granted in TEST.
      const published=Date.parse(row.published_at||row.created_at);
      const expires_at=row.expires_at||(category.source==='service_provider'&&['active','expired'].includes(row.status)&&Number.isFinite(published)?new Date(published+30*86400000).toISOString():null);
      rows.push({ ...row, expires_at, status:row.status==='active'&&expires_at&&Date.parse(expires_at)<=Date.now()?'expired':row.status, _category: category.key, _categoryTitle: category.title, _source: category.source } as unknown as Listing);
    }
  }

  const unique = [...new Map(rows.map(row => [`${row._source}:${row.id}`, row])).values()];
  if(unique.some(row=>['pending','rejected'].includes(row.status||''))){
    const result=await client.rpc('austa_my_listing_reviews');
    if(!result.error)for(const row of unique){
      const review=(result.data||[]).find((r:any)=>r.listing_id===row.id&&r.source===row._source+'_listings');
      if(review?.reason)row._reviewReason=review.reason;
    }
  }
  try{const likes=await client.rpc('austa_my_listing_favorite_counts');if(!likes.error&&Array.isArray(likes.data)){const counts=new Map(likes.data.map((r:any)=>[r.listing_source+':'+r.listing_id,Number(r.favorite_count)]));for(const row of unique)(row as Listing & {_favoriteCount?:number})._favoriteCount=Number(counts.get(row._source+':'+row.id)||0);}}catch{/* count unavailable */}
  return { rows: unique.sort((a,b)=>Date.parse(String(b.created_at||0))-Date.parse(String(a.created_at||0))), errors };
}

/** One stable category/source mapping for the owner renewal RPC. */
export async function renewOwnedListing(client: any, row: Record<string, any>, requestId: string) {
  if (!row?.owner_id || !row.id || !row._source || row.status !== 'expired') {
    throw new Error('Yalnız sahibinə aid vaxtı bitmiş elan yenilənə bilər.');
  }
  const session = await client.auth.getUser();
  if (session.error) throw session.error;
  if (session.data?.user?.id !== row.owner_id) throw new Error('Elanın sahibi təsdiqlənmədi.');
  const result = await client.rpc('austa_renew_listing', {
    p_source: row._source,
    p_listing_id: row.id,
    p_request_id: requestId,
  });
  if (result.error) throw result.error;
  const renewed = Array.isArray(result.data) ? result.data[0] : result.data;
  if (renewed?.listing_id !== row.id || renewed?.status !== 'active' || !renewed?.expires_at) {
    throw new Error('Elan yenilənməsi server tərəfindən təsdiqlənmədi.');
  }
  return renewed as { listing_id: string; status: string; expires_at: string; replayed: boolean };
}

export function filterOwnedListings(rows: Record<string, any>[], filter: OwnedListingFilter, now = Date.now()): Record<string, any>[] {
  return rows.filter(item => {
    const promoActive = Boolean(item.promotion_until && Date.parse(String(item.promotion_until)) > now &&
      (!item.promotion_started_at || Date.parse(String(item.promotion_started_at)) <= now));
    if (filter === 'vip' || filter === 'premium') return item.promotion_type === filter && promoActive;
    if (filter === 'inactive') return ['inactive', 'archived', 'sold', 'rented'].includes(String(item.status));
    return filter === 'all' || item.status === filter;
  });
}

function detailObject(value: unknown): Record<string, any> {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value as Record<string, any>;
  if (typeof value === 'string') {
    try { const parsed = JSON.parse(value); return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}; }
    catch { return {}; }
  }
  return {};
}

/** Real category-specific details used when a listing source has no price column. */
export function ownedListingServiceDetails(row: Record<string, any>): string[] {
  const details = detailObject(row.details);
  const category = row._category as CategoryKey | undefined;
  if (category === 'service') return [row.specialty, row.services || details.services, details.price_policy, row.region || details.city, row.working_hours || details.working_hours].filter(Boolean).map(String);
  if (category === 'usta') return [row.specialty, row.services || details.services, row.experience || details.experience, row.region || details.service_area, row.working_hours || details.working_hours].filter(Boolean).map(String);
  if (category === 'sober_driver') return [details.city, details.service_area, details.minimum_order_price, details.rate_per_km, details.rate_per_hour, details.night_rate, details.waiting_fee].filter(value => value != null && String(value).trim() !== '').map(String);
  if (category === 'leasing') return [details.company_name, details.city, details.vehicle_condition, details.minimum_financing, details.maximum_financing, details.currency].filter(value => value != null && String(value).trim() !== '').map(String);
  if (category === 'insurance') return [details.company_name, details.city, details.insurance_types, details.coverage, details.franchise, details.payment_methods].filter(Boolean).map(String);
  return [];
}

export function ownedListingTitle(row: Record<string, any>): string {
  if (row._category === 'cars' || row._category === 'rent') return [row.brand, row.model].filter(Boolean).join(' ') || 'A-USTA elanı';
  const details = detailObject(row.details);
  return String(row.title || row.dealer_name || details.company_name || row.name || row.specialty || 'A-USTA elanı');
}

export function ownedListingDirectPrice(row: Record<string, any>): { amount: number | string; currency: string; perDay: boolean } | null {
  if (row._source === 'service_provider' || ['service', 'usta', 'insurance', 'leasing', 'sober_driver'].includes(String(row._category))) return null;
  const amount = row._category === 'rent' ? row.daily_price : row.price;
  if (amount == null || !Number.isFinite(Number(amount))) return null;
  const code = ['AZN', 'USD', 'EUR'].includes(row.currency) ? row.currency : 'AZN';
  return { amount, currency: code, perDay: row._category === 'rent' };
}
