// A notification response is retained by Expo until explicitly cleared.
// Persist the consumed identifier so reopening the app cannot replay an old Inbox route.
const STORAGE_KEY = 'austa:notification-response:v1';
const LEGACY_COLD_MAX_AGE_MS = 15 * 60 * 1000;
type LaunchResponse = { id: string; date: number; action: string };
type ResponseStore = { getItem(key: string): Promise<string | null>; setItem(key: string, value: string): Promise<void> };

export function createNotificationLaunchGate(store: ResponseStore, clearNative: () => Promise<void>, defaultAction: string, now = Date.now) {
  const seen = new Set<string>();
  let queue = Promise.resolve();
  const process = async (response: LaunchResponse | null, cold: boolean, open: () => void, active: () => boolean) => {
    if (!active()) return;
    let stored: string | null;
    try { stored = await store.getItem(STORAGE_KEY); }
    catch {
      // Never replay an uncertain cold-start response when storage is inaccessible.
      if (response && !cold && response.id && response.action === defaultAction && !seen.has(response.id)) {
        seen.add(response.id);
        if (active()) open();
      }
      if (response) await clearNative().catch(() => {});
      return;
    }
    if (!active()) return;
    let previous: string[] = [];
    try {
      const parsed = stored === null ? [] : JSON.parse(stored);
      if (Array.isArray(parsed)) previous = parsed.filter((id): id is string => typeof id === 'string').slice(-32);
      else stored = null;
    } catch { stored = null; }
    if (!response) {
      if (stored === null) await store.setItem(STORAGE_KEY, JSON.stringify(previous)).catch(() => {});
      return;
    }
    const duplicate = seen.has(response.id) || previous.includes(response.id);
    const age = now() - response.date;
    // On the first launch after upgrading only, reject legacy retained responses
    // that are no longer recent. Thereafter actual old notification taps work.
    const legacyStale = cold && stored === null && (!Number.isFinite(age) || age < -60_000 || age > LEGACY_COLD_MAX_AGE_MS);
    if (response.id) seen.add(response.id);
    try {
      if (response.id) await store.setItem(STORAGE_KEY, JSON.stringify([...previous.filter(id => id !== response.id),response.id].slice(-32)));
      await clearNative().catch(() => {});
    } catch {
      await clearNative().catch(() => {});
      if (cold) return;
    }
    if (!duplicate && !legacyStale && response.id && response.action === defaultAction && active()) open();
  };
  return (response: LaunchResponse | null, cold: boolean, open: () => void, active: () => boolean = () => true) => {
    const task = queue.then(() => process(response, cold, open, active));
    queue = task.catch(() => {});
    return task;
  };
}
