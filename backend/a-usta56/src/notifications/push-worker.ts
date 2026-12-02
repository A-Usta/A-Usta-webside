import { supabase } from '../config/supabase.js';

type PushJob = {
  outbox_id: string;
  notification_id: string;
  device_id: string;
  expo_push_token: string;
  event_key: string;
  event_type: string;
  title: string;
  body: string;
  target_path: string;
  attempt: number;
};

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
const EXPO_RECEIPTS_URL = 'https://exp.host/--/api/v2/push/getReceipts';
function channelFor(type: string) {
  if (type === 'service_order_offered') return { channelId: 'new_orders', sound: 'austa_order.wav' };
  if (type === 'listing_message') return { channelId: 'messages', sound: 'default' };
  if (type === 'service_order_status') return { channelId: 'order_updates', sound: 'default' };
  return { channelId: 'system', sound: 'default' };
}

async function expoRequest(url: string, body: unknown) {
  const headers: Record<string, string> = { accept: 'application/json', 'content-type': 'application/json' };
  const accessToken = process.env.EXPO_ACCESS_TOKEN?.trim();
  if (accessToken) headers.authorization = `Bearer ${accessToken}`;
  return fetch(url, { method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(20_000) });
}

async function finish(id: string, receiptId: string | null, errorCode: string | null, retrySeconds = 60) {
  const result = await supabase.rpc('austa_finish_notification_push', {
    p_outbox_id: id,
    p_receipt_id: receiptId,
    p_error_code: errorCode,
    p_retry_seconds: retrySeconds,
  });
  if (result.error) throw result.error;
}

async function sendPending() {
  const claimed = await supabase.rpc('austa_claim_notification_push', { p_limit: 50 });
  if (claimed.error) throw claimed.error;
  const jobs = (Array.isArray(claimed.data) ? claimed.data : []) as PushJob[];
  for (let offset = 0; offset < jobs.length; offset += 100) {
    const batch = jobs.slice(offset, offset + 100);
    try {
      const response = await expoRequest(EXPO_PUSH_URL, batch.map((job) => ({
        to: job.expo_push_token,
        title: job.title,
        body: job.body,
        sound: channelFor(job.event_type).sound,
        channelId: channelFor(job.event_type).channelId,
        priority: 'high',
        ttl: 60,
        data: { target_path: job.target_path, event_type: job.event_type, notification_id: job.notification_id },
      })));
      if (!response.ok) {
        const retryAfter = Number(response.headers.get('retry-after')) || 60;
        for (const job of batch) await finish(job.outbox_id, null, `expo_http_${response.status}`, retryAfter);
        continue;
      }
      const payload = await response.json() as { data?: Array<{ status?: string; id?: string; message?: string; details?: { error?: string } }> };
      for (const [i, job] of batch.entries()) {
        const ticket = payload.data?.[i];
        if (ticket?.status === 'ok' && ticket.id) await finish(job.outbox_id, ticket.id, null);
        else await finish(job.outbox_id, null, ticket?.details?.error || 'expo_ticket_error');
      }
    } catch {
      for (const job of batch) await finish(job.outbox_id, null, 'expo_transport_error', Math.min(3600, 15 * 2 ** Math.min(job.attempt, 8)));
    }
  }
  return jobs.length;
}

async function checkReceipts() {
  const claimed = await supabase.rpc('austa_claim_notification_receipts', { p_limit: 100 });
  if (claimed.error) throw claimed.error;
  const rows = (Array.isArray(claimed.data) ? claimed.data : []) as Array<{ outbox_id: string; receipt_id: string; push_device_id: string }>;
  if (!rows.length) return 0;
  const ids = rows.map((row) => row.receipt_id);
  const response = await expoRequest(EXPO_RECEIPTS_URL, { ids });
  if (!response.ok) return 0;
  const payload = await response.json() as { data?: Record<string, { status?: string; details?: { error?: string } }> };
  for (const row of rows) {
    const receipt = payload.data?.[row.receipt_id];
    if (!receipt) continue;
    const result = await supabase.rpc('austa_finish_notification_receipt', {
      p_outbox_id: row.outbox_id,
      p_error_code: receipt.status === 'error' ? (receipt.details?.error || 'expo_receipt_error') : null,
    });
    if (result.error) throw result.error;
  }
  return rows.length;
}

export async function notificationPushCycle() {
  const [sent, receipts] = await Promise.all([sendPending(), checkReceipts()]);
  return { sent, receipts };
}

export type NotificationPushWorkerHealth = {
  enabled: true;
  running: boolean;
  completedCycles: number;
  consecutiveFailures: number;
  lastCycleAt: string | null;
  lastSuccessfulCycleAt: string | null;
};

export function startNotificationPushWorker(pollIntervalMs = 5000) {
  let stopping = false;
  let running = true;
  let wake: (() => void) | null = null;
  let completedCycles = 0;
  let consecutiveFailures = 0;
  let lastCycleAt: string | null = null;
  let lastSuccessfulCycleAt: string | null = null;
  const completion = (async () => {
    while (!stopping) {
      lastCycleAt = new Date().toISOString();
      try {
        const result = await notificationPushCycle();
        completedCycles += 1;
        consecutiveFailures = 0;
        lastSuccessfulCycleAt = new Date().toISOString();
        if (result.sent || result.receipts) console.info(JSON.stringify({ event: 'notification_push_cycle', ...result }));
      } catch {
        consecutiveFailures += 1;
        console.warn(JSON.stringify({ event: 'notification_push_worker_unavailable', consecutiveFailures }));
      }
      if (!stopping) {
        const backoff = consecutiveFailures > 0
          ? Math.min(60_000, pollIntervalMs * 2 ** Math.min(consecutiveFailures, 4))
          : pollIntervalMs;
        await new Promise<void>((resolve) => {
          const timer = setTimeout(() => { wake = null; resolve(); }, backoff);
          wake = () => { clearTimeout(timer); wake = null; resolve(); };
        });
      }
    }
  })().finally(() => { running = false; });

  return {
    health(): NotificationPushWorkerHealth {
      return { enabled: true, running, completedCycles, consecutiveFailures, lastCycleAt, lastSuccessfulCycleAt };
    },
    async stop() {
      stopping = true;
      wake?.();
      await completion;
    },
    completion,
  };
}

export async function runNotificationPushWorker() {
  const worker = startNotificationPushWorker();
  process.once('SIGTERM', () => { void worker.stop(); });
  process.once('SIGINT', () => { void worker.stop(); });
  await worker.completion;
}
