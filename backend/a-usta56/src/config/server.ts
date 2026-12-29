import { listingReviewAdminRoutes } from '../routes/listing-review-admin.js';
import Fastify from "fastify";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import sensible from "@fastify/sensible";
import multipart from "@fastify/multipart";
import { env } from "./env.js";

import { serviceOrderRoutes } from "../routes/service-orders.js";
import { kapitalTestPaymentRoutes } from "../routes/kapital-test-payments.js";
import { authRoutes } from "../routes/auth.js";
import { listingMediaRoutes } from "../routes/listing-media.js";
import { googlePlacesRoutes } from "../routes/google-places.js";
import { providerServiceTariffRoutes } from "../routes/provider-service-tariffs.js";
import { whatsappSupportRoutes } from "../routes/whatsapp-support.js";
import { whatsappWebhookProxyRoutes } from "../routes/whatsapp-webhook-proxy.js";
import { supabase } from "./supabase.js";
import { startListingReviewWorker } from "../notifications/listing-review-worker.js";
import { startNotificationPushWorker } from "../notifications/push-worker.js";
import { diagnosticsOptions, installDiagnostics } from "../diagnostics/foundation.js";

import { installAdmission, admissionPolicy } from "../diagnostics/admission.js";

const app = Fastify(diagnosticsOptions);
installDiagnostics(app);
installAdmission(app);

await app.register(cors, {
  origin: env.corsOrigins,
  credentials: true,
  exposedHeaders: ["x-request-id"],
});

await app.register(helmet);

await app.register(sensible);

await app.register(multipart, {
  limits: admissionPolicy.multipart,
});

let listingReviewWorker: ReturnType<typeof startListingReviewWorker> = null;
let notificationPushWorker: ReturnType<typeof startNotificationPushWorker> | null = null;
if (env.notificationPushWorkerRequested && !env.notificationPushWorkerEnabled) {
  app.log.warn({ event: "notification_push_worker_not_started", reason: "test_environment_guard" });
}

app.get("/health", async () => {
  return {
    status: "ok",
    service: "A-USTA backend",
    notificationPushWorker: notificationPushWorker?.health() ?? { enabled: false, running: false },
  };
});

await app.register(serviceOrderRoutes);

await app.register(authRoutes);

await app.register(kapitalTestPaymentRoutes);

await app.register(listingMediaRoutes);
await app.register(listingReviewAdminRoutes);

await app.register(googlePlacesRoutes);

await app.register(providerServiceTariffRoutes);

await app.register(whatsappSupportRoutes);

await app.register(whatsappWebhookProxyRoutes);

const port = Number(process.env.PORT || 3000);

app.addHook("onClose", async () => {
  await notificationPushWorker?.stop();
  await listingReviewWorker?.stop();
});

let shutdownStarted = false;
const shutdown = () => {
  if (shutdownStarted) return;
  shutdownStarted = true;
  void app.close().catch(() => { process.exitCode = 1; });
};
process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);

await app.listen({
  port,
  host: "0.0.0.0",
});

listingReviewWorker = startListingReviewWorker(supabase);
if (env.notificationPushWorkerEnabled) {
  notificationPushWorker = startNotificationPushWorker();
  app.log.info({ event: "notification_push_worker_started", environment: "test" });
}
