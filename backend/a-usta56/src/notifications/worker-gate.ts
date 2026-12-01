const TEST_SUPABASE_URL = "https://xnhxneziasqthkhhntkv.supabase.co";

export type PushWorkerEnvironment = Record<string, string | undefined>;

export function shouldEnableNotificationPushWorker(environment: PushWorkerEnvironment): boolean {
  if (environment.NOTIFICATION_PUSH_WORKER_ENABLED?.trim().toLowerCase() !== "true") return false;
  if (environment.AUSTA_ENV?.trim().toLowerCase() !== "test") return false;

  try {
    const configured = new URL(environment.SUPABASE_URL?.trim() ?? "");
    return configured.origin === TEST_SUPABASE_URL && !configured.username && !configured.password
      && configured.pathname === "/" && !configured.search && !configured.hash;
  } catch {
    return false;
  }
}
