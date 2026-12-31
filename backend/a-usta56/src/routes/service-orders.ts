import { authority, authorityFailure, decision, uploadResponse, type Upload } from "../authority/durable-quotas.js";
import { managedUpload } from "../authority/upload-reservations.js";
import { installAdmission, admitResource, admissionPolicy } from "../diagnostics/admission.js";
import { logDiagnostic } from "../diagnostics/foundation.js";
import { serviceNumber, validateServiceOrderRequest } from "../validation/service-orders.js";
import { readActiveApprovedTariff, verifiedProviderListing } from "./provider-service-tariffs.js";
import { calculateTariffEstimate, type ProviderTariff } from "../services/provider-service-pricing.js";
import type { FastifyInstance } from "fastify";
import { randomUUID } from "node:crypto";
import { supabase } from "../config/supabase.js";
import { mapReadsBounded, serviceReadPool } from "../config/read-pool.js";
import {
  requireAuth,
  type AuthenticatedRequest,
} from "../middleware/auth.js";

type RpcError = { code?: string; message?: string } | null;
function priceSnapshot(order: Record<string, unknown>) {
  return Object.fromEntries(["price_status","proposed_price","final_price","price_offered_at","price_responded_at"].map(k => [k, order[k] ?? null]));
}
function rpcFailure(reply: import("fastify").FastifyReply, error: RpcError, message: string) {
  if (error?.code === "PT001") return reply.code(503).send({ error: "Service Unavailable", message: "Ödəniş provayderi və ya təsdiqlənmiş komissiya tarifi hazır deyil; maliyyə əməliyyatı aparılmadı." });
  if (error?.code === "PT004") return sendConflict(reply, "Usta balansı komissiya rezervi üçün kifayət etmir; sifariş qəbul edilmədi.");
  if (error?.code === "PT002") return sendConflict(reply, "Sifarişin təsdiqlənmiş qiyməti və statusu komissiya rezervinə uyğun deyil.");
  if (error?.code === "PT003") return sendConflict(reply, "Mövcud sifariş rezervi dəyişdirilə bilmədi; maliyyə əməliyyatı aparılmadı.");
  if (error?.code === "22003" || error?.code === "22023") return sendBadRequest(reply, message);
  if (error?.code === "42501") return sendForbidden(reply, message);
  return sendConflict(reply, message);
}
function definiteRpcAbort(error: RpcError) {
  // Only SQLSTATE errors prove PostgreSQL aborted the statement. HTTP/transport
  // errors and thrown promises are ambiguous, including a lost success response.
  return !!error?.code && /^(?:22|23|40|42|55|P0)[0-9A-Z]{3}$/.test(error.code);
}
export async function appendEvidenceSafely(args: Record<string, unknown>) {
  let ambiguous = false;
  let lastError: RpcError = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const result = await supabase.rpc("austa_p2c_append_evidence", args);
      if (!result.error && result.data) return { data: result.data, error: null, definiteAbort: false };
      lastError = result.error;
      if (!definiteRpcAbort(result.error)) ambiguous = true;
      if (definiteRpcAbort(result.error) && result.error?.code !== "55P03")
        return { data: null, error: result.error, definiteAbort: !ambiguous };
    } catch { ambiguous = true; lastError = { message: "Unconfirmed evidence transport outcome" }; }
  }
  return { data: null, error: lastError, definiteAbort: !ambiguous };
}

/*
 * ============================================================
 * A-USTA SERVICE ORDERS
 * ============================================================
 *
 * Customer:
 * GET /service-orders
 * POST /service-orders
 * PATCH /service-orders/:orderId/cancel
 *
 * Customer:
 * POST /service-orders/:orderId/assignments
 *
 * Provider:
 * GET /service-order-assignments
 * PATCH /service-order-assignments/:assignmentId/accept
 * PATCH /service-order-assignments/:assignmentId/reject
 * PATCH /service-order-assignments/:assignmentId/start
 * PATCH /service-order-assignments/:assignmentId/complete
 *
 * Flow:
 *
 * pending
 *    ↓
 * offered assignment
 *    ↓
 * accepted
 *    ↓
 * in_progress
 *    ↓
 * completed
 *
 * ============================================================
 */

const allowedCategories = [
  "mechanic_service",
  "tow_service",
  "cargo_service",
] as const;

const allowedUrgencies = [
  "normal",
  "urgent",
] as const;

const allowedServiceModes = [
  "mobile",
  "shop",
] as const;

const allowedPriceStatuses = [
  "unknown",
  "estimated",
  "confirmed",
  "final",
] as const;

const allowedProviderTypes = [
  "mechanic",
  "shop",
  "tow",
  "cargo",
] as const;

type ServiceCategory =
  (typeof allowedCategories)[number];

type Urgency =
  (typeof allowedUrgencies)[number];

type ServiceMode =
  (typeof allowedServiceModes)[number];

type PriceStatus =
  (typeof allowedPriceStatuses)[number];

type ProviderType =
  (typeof allowedProviderTypes)[number];

type CreateServiceOrderBody = {
  vehicle_id?: unknown;
  service_category?: unknown;
  service_description?: unknown;
  urgency?: unknown;
  service_mode?: unknown;
  payment_method?: unknown;
  address?: unknown;
  region?: unknown;
  district?: unknown;
  latitude?: unknown;
  longitude?: unknown;
  estimated_price_min?: unknown;
  estimated_price_max?: unknown;
  price_status?: unknown;
  customer_note?: unknown;

  client_order_id?: unknown;
  form_version?: unknown;
  answers?: unknown;
  evidence_files?: unknown;
  provider_listing_id?: unknown;
  pricing_service_code?: unknown;
  pricing_quantity?: unknown;
};

type AssignmentBody = {
  provider_id?: unknown;
  provider_type?: unknown;
  distance_km?: unknown;
};

type CompleteAssignmentBody = {
  final_price?: unknown;
  price_status?: unknown;
};

type ServiceWorkReportBody = {
  parts_replaced?: unknown;
  work_performed?: unknown;
};

function validateServiceWorkReport(body: ServiceWorkReportBody) {
  if (!Array.isArray(body.parts_replaced) || body.parts_replaced.length > 50) return null;
  const parts: string[] = [];
  for (const value of body.parts_replaced) {
    if (typeof value !== "string") return null;
    const part = value.trim();
    if (!part || part.length > 120) return null;
    if (!parts.includes(part)) parts.push(part);
  }
  if (typeof body.work_performed !== "string") return null;
  const workPerformed = body.work_performed.trim();
  if (workPerformed.length < 3 || workPerformed.length > 4000) return null;
  return { parts_replaced: parts, work_performed: workPerformed };
}

function isNonEmptyString(
  value: unknown,
): value is string {
  return (
    typeof value === "string" &&
    value.trim().length > 0
  );
}

function optionalString(
  value: unknown,
): string | null {
  if (!isNonEmptyString(value)) {
    return null;
  }

  return value.trim();
}

function optionalNumber(value: unknown): number | null {
  return serviceNumber(value);
}

function optionalJsonArray(
  value: unknown,
): unknown[] | null {
  if (
    value === undefined ||
    value === null ||
    value === ""
  ) {
    return [];
  }

  if (!Array.isArray(value)) {
    return null;
  }

  return value;
}

function validateEvidenceFiles(
  value: unknown,
  customerId: string,
): unknown[] | null {
  const files =
    optionalJsonArray(value);

  if (files === null) {
    return null;
  }

  const requiredPrefix =
    `${customerId}/`;

  for (const item of files) {
    if (
      typeof item !== "object" ||
      item === null
    ) {
      return null;
    }

    const record =
      item as Record<string, unknown>;

    if (
      record.bucket !==
      "service-evidence"
    ) {
      return null;
    }

    if (
      typeof record.path !==
      "string"
    ) {
      return null;
    }

    if (
      !record.path.startsWith(
        requiredPrefix,
      )
    ) {
      return null;
    }

    if (
      record.path
        .split("/")
        .includes("..")
    ) {
      return null;
    }
  }

  return files;
}

type ServiceEvidenceStage =
  | "problem"
  | "before"
  | "after";

type ServiceEvidenceRecord = {
  bucket: "service-evidence";
  path: string;
  category: ServiceEvidenceStage;
  content_type?: string;
  uploaded_at?: string;
  assignment_id?: string;
};

function getEvidenceRecords(
  value: unknown,
): ServiceEvidenceRecord[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter(
    (
      item,
    ): item is ServiceEvidenceRecord => {
      if (
        typeof item !== "object" ||
        item === null
      ) {
        return false;
      }

      const record =
        item as Record<string, unknown>;

      return (
        record.bucket ===
          "service-evidence" &&
        typeof record.path ===
          "string" &&
        (
          record.category ===
            "problem" ||
          record.category ===
            "before" ||
          record.category ===
            "after"
        )
      );
    },
  );
}

async function attachEvidenceUrls<T extends { evidence_files?: unknown }>(order: T) {
  const records = getEvidenceRecords(order.evidence_files);
  if (!records.length) return order;
  const { data, error } = await serviceReadPool.run(() => supabase.storage.from("service-evidence")
    .createSignedUrls(records.map((record) => record.path), 60 * 60));
  if (error || !data) throw error ?? new Error("Evidence signing returned no data");
  return {
    ...order,
    evidence_files: records.map((record, index) => ({
      ...record,
      signed_url: data[index]?.signedUrl ?? null,
    })),
  };
}

function hasAssignmentEvidence(
  evidenceFiles: unknown,
  category: "before" | "after",
  assignmentId: string,
): boolean {
  return getEvidenceRecords(
    evidenceFiles,
  ).some(
    (file) =>
      file.category === category &&
      file.assignment_id ===
        assignmentId,
  );
}

function safeFileExtension(
  mimeType: string,
): string | null {
  switch (mimeType) {
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    default:
      return null;
  }
}

function isAllowed<T extends readonly string[]>(
  value: unknown,
  allowed: T,
): value is T[number] {
  return (
    typeof value === "string" &&
    (allowed as readonly string[]).includes(value)
  );
}

function getAuthenticatedUserId(
  request: import("fastify").FastifyRequest,
): string {
  return (request as AuthenticatedRequest).user.id;
}

function expectedProviderType(
  category: ServiceCategory,
  serviceMode: ServiceMode,
): ProviderType {
  switch (category) {
    case "mechanic_service":
      return serviceMode === "shop"
        ? "shop"
        : "mechanic";

    case "tow_service":
      return "tow";

    case "cargo_service":
      return "cargo";
  }
}

type ProviderServiceType =
  | "mechanic_mobile"
  | "mechanic_shop"
  | "tow"
  | "cargo";

type MatchingProvider = {
  provider_id: string;
  provider_type: ProviderType;
  service_type: ProviderServiceType;
  distance_km: number;
  service_radius_km: number;
  location_updated_at: string | null;
};

function expectedProviderServiceType(
  category: ServiceCategory,
  serviceMode: ServiceMode,
): ProviderServiceType {
  switch (category) {
    case "mechanic_service":
      return serviceMode === "shop"
        ? "mechanic_shop"
        : "mechanic_mobile";

    case "tow_service":
      return "tow";

    case "cargo_service":
      return "cargo";
  }
}

async function inspectProviderEligibility(
  providerId: string,
  options: { requireKyc?: boolean } = {},
): Promise<{ eligible: true; role: ProviderType } | { eligible: false; reason: "profile_missing" | "inactive" | "not_provider" | "kyc_missing" | "kyc_not_approved" | "role_mismatch" | "database_error"; error?: unknown }> {
  let profileResult: { data: any; error: any };
  try {
    profileResult = await supabase.from("profiles").select("id, role, is_active").eq("id", providerId).maybeSingle();
  } catch (error) {
    return { eligible: false, reason: "database_error", error };
  }
  const { data: profile, error: profileError } = profileResult;
  if (profileError) return { eligible: false, reason: "database_error", error: profileError };
  if (!profile || profile.id !== providerId) return { eligible: false, reason: "profile_missing" };
  if (profile.is_active !== true) return { eligible: false, reason: "inactive" };
  if (!isAllowed(profile.role, allowedProviderTypes)) return { eligible: false, reason: "not_provider" };
  if (options.requireKyc === false) return { eligible: true, role: profile.role };

  let providerProfileResult: { data: any; error: any };
  try {
    providerProfileResult = await supabase.from("provider_profiles").select("user_id, requested_role, kyc_status").eq("user_id", providerId).maybeSingle();
  } catch (error) {
    return { eligible: false, reason: "database_error", error };
  }
  const { data: providerProfile, error: providerProfileError } = providerProfileResult;
  if (providerProfileError) return { eligible: false, reason: "database_error", error: providerProfileError };
  if (!providerProfile) return { eligible: false, reason: "kyc_missing" };
  if (providerProfile.requested_role !== profile.role) return { eligible: false, reason: "role_mismatch" };
  if (providerProfile.kyc_status !== "approved") return { eligible: false, reason: "kyc_not_approved" };
  return { eligible: true, role: profile.role };
}

async function requireProviderEligibility(
  request: import("fastify").FastifyRequest,
  reply: import("fastify").FastifyReply,
  providerId: string,
  options: { requireKyc?: boolean; omitIneligible?: boolean } = {},
): Promise<ProviderType | null> {
  const result = await inspectProviderEligibility(providerId, options);
  if (result.eligible) return result.role;

  if (result.reason === "database_error") {
    logDiagnostic(request, "database_or_rpc", result.error);
    sendServerError(reply, "Provider eligibility could not be verified");
    return null;
  }
  if (options.omitIneligible) return null;
  if (result.reason === "profile_missing") {
    sendNotFound(reply, "Provider profile not found");
    return null;
  }
  if (result.reason === "inactive") {
    sendConflict(reply, "Provider is not active");
    return null;
  }
  sendForbidden(reply, "Provider is not eligible for this operation");
  return null;
}

// Discovery is read-only until every candidate's live profile and KYC check
// succeeds. The distance-sorted RPC order is preserved; an error in any
// parallel wave fails closed before a single assignment can be created.
async function filterEligibleMatches(
  request: import("fastify").FastifyRequest,
  reply: import("fastify").FastifyReply,
  discovered: MatchingProvider[],
  providerType: ProviderType,
  serviceType: ProviderServiceType,
  customerId: string,
): Promise<MatchingProvider[] | null> {
  const eligible: MatchingProvider[] = [];
  for (let offset = 0; offset < discovered.length; offset += 4) {
    const batch = discovered.slice(offset, offset + 4);
    const results = await Promise.all(batch.map(provider => inspectProviderEligibility(provider.provider_id)));
    for (let i = 0; i < batch.length; i++) {
      const provider = batch[i], result = results[i];
      if (!result.eligible) {
        if (result.reason === "database_error") {
          logDiagnostic(request, "database_or_rpc", result.error);
          sendServerError(reply, "Provider eligibility could not be verified");
          return null;
        }
        continue;
      }
      if (result.role === provider.provider_type && provider.provider_type === providerType &&
          provider.service_type === serviceType && provider.provider_id !== customerId) eligible.push(provider);
    }
  }
  return eligible;
}

function sendBadRequest(
  reply: import("fastify").FastifyReply,
  message: string,
) {
  return reply.code(400).send({
    error: "Bad Request",
    message,
  });
}

function sendForbidden(
  reply: import("fastify").FastifyReply,
  message: string,
) {
  return reply.code(403).send({
    error: "Forbidden",
    message,
  });
}

function sendNotFound(
  reply: import("fastify").FastifyReply,
  message: string,
) {
  return reply.code(404).send({
    error: "Not Found",
    message,
  });
}

function sendConflict(
  reply: import("fastify").FastifyReply,
  message: string,
) {
  return reply.code(409).send({
    error: "Conflict",
    message,
  });
}

function sendServerError(
  reply: import("fastify").FastifyReply,
  message: string,
) {
  return reply.code(500).send({
    error: "Internal Server Error",
    message,
  });
}

export async function serviceOrderRoutes(
  app: FastifyInstance,
) {
  installAdmission(app);
  app.get("/service-order-uploads/:reservationId", {preHandler:requireAuth}, async(request,reply)=>{
    const actor=getAuthenticatedUserId(request),id=(request.params as {reservationId:string}).reservationId;
    if(!/^[0-9a-f-]{36}$/.test(id))return reply.code(400).send({error:"Bad Request"});
    try {const r=await authority<Upload>("austa_e2b_get_upload",{p_actor_id:actor,p_id:id});
      if(!decision(request,reply,r))return uploadResponse(reply,r,true);
    }catch(error){return authorityFailure(request,reply,error);}
  });
  app.get("/service-order-upload-operations/:key", {preHandler:requireAuth}, async(request,reply)=>{
    const actor=getAuthenticatedUserId(request),key=(request.params as {key:string}).key;
    if(!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(key))return reply.code(400).send({error:"Bad Request"});
    try {const r=await authority<Upload>("austa_e2b_get_upload",{p_actor_id:actor,p_key:key});
      if(!decision(request,reply,r))return uploadResponse(reply,r,true);
    }catch(error){return authorityFailure(request,reply,error);}
  });
  /*
   * ==========================================================
   * GET /service-orders
   * Customer öz service order-lərini görür.
   * ==========================================================
   */

  app.get(
    "/service-orders",
    {
      preValidation: validateServiceOrderRequest,
      preHandler: requireAuth,
    },
    async (request, reply) => {
      const customerId =
        getAuthenticatedUserId(request);

      const { data, error } = await supabase
        .from("service_orders")
        .select("*")
        .eq("customer_id", customerId)
        .order("created_at", {
          ascending: false,
        });

      if (error) {
        logDiagnostic(request, "database_or_rpc", error);

        return sendServerError(
          reply,
          "Service orders could not be loaded",
        );
      }

      const orders = data ?? [];
      const orderIds = orders.map(
        (order) => order.id,
      );

      if (orderIds.length === 0) {
        return reply.send({
          orders: [],
        });
      }

      const {
        data: assignments,
        error: assignmentsError,
      } = await supabase
        .from(
          "service_order_assignments",
        )
        .select(
          "id, order_id, provider_id, provider_type, status, accepted_at, completed_at",
        )
        .in("order_id", orderIds)
        .in("status", [
          "accepted",
          "completed",
        ]);

      if (assignmentsError) {
        logDiagnostic(request, "database_or_rpc", assignmentsError);

        return sendServerError(
          reply,
          "Service order provider information could not be loaded",
        );
      }

      const providerIds = [
        ...new Set(
          (assignments ?? []).map(
            (assignment) =>
              assignment.provider_id,
          ),
        ),
      ];

      let providers: Array<{
        id: string;
        full_name: string | null;
        phone: string | null;
        avatar_url: string | null;
        role: string | null;
      }> = [];

      if (providerIds.length > 0) {
        const {
          data: providerRows,
          error: providersError,
        } = await supabase
          .from("profiles")
          .select(
            "id, full_name, phone, avatar_url, role",
          )
          .in("id", providerIds);

        if (providersError) {
          logDiagnostic(request, "database_or_rpc", providersError);

          return sendServerError(
            reply,
            "Assigned provider profiles could not be loaded",
          );
        }

        providers =
          providerRows ?? [];
      }

      const providerById =
        new Map(
          providers.map(
            (provider) => [
              provider.id,
              provider,
            ],
          ),
        );

      const assignmentByOrderId =
        new Map<
          string,
          {
            id: string;
            order_id: string;
            provider_id: string;
            provider_type: string;
            status: string;
            accepted_at: string | null;
            completed_at: string | null;
          }
        >(
          (
            (assignments ?? []) as Array<{
              id: string;
              order_id: string;
              provider_id: string;
              provider_type: string;
              status: string;
              accepted_at: string | null;
              completed_at: string | null;
            }>
          ).map(
            (assignment) => [
              assignment.order_id,
              assignment,
            ],
          ),
        );

      const enrichedOrders =
        orders.map((order) => {
          const assignment =
            assignmentByOrderId.get(
              order.id,
            );

          if (!assignment) {
            return {
              ...order,
              assignment: null,
              provider: null,
            };
          }

          return {
            ...order,
            assignment,
            provider:
              providerById.get(
                assignment.provider_id,
              ) ?? null,
          };
        });

      let ordersWithEvidence: typeof enrichedOrders;
      try {
        ordersWithEvidence = await mapReadsBounded(enrichedOrders, 4, (order) => attachEvidenceUrls(order));
      } catch (e) {
        logDiagnostic(request, "database_or_rpc", e);
        return sendServerError(reply, "Service order evidence could not be authorized");
      }

      return reply.send({
        orders: ordersWithEvidence,
      });
    },
  );

  /*
   * ==========================================================
   * POST /service-orders
   * Yeni service order yaradır.
   * ==========================================================
   */

  app.post(
    "/service-orders",
    {
      preValidation: validateServiceOrderRequest,
      preHandler: requireAuth,
    },
    async (request, reply) => {
      const customerId =
        getAuthenticatedUserId(request);

      try {
        const admitted=await authority<{enabled?:boolean;code?:string;retry_after_seconds?:number}>("austa_e2b_admit_order_create",{p_actor_id:customerId});
        if(decision(request,reply,admitted))return;
      } catch(error) {return authorityFailure(request,reply,error);}

      const body =
        (request.body ?? {}) as CreateServiceOrderBody;

      if (
        !isAllowed(
          body.service_category,
          allowedCategories,
        )
      ) {
        return sendBadRequest(
          reply,
          "service_category must be mechanic_service, tow_service, or cargo_service",
        );
      }

      const serviceCategory =
        body.service_category;

      const urgency: Urgency =
        body.urgency === undefined ||
        body.urgency === null ||
        body.urgency === ""
          ? "normal"
          : (body.urgency as Urgency);

      if (
        !isAllowed(
          urgency,
          allowedUrgencies,
        )
      ) {
        return sendBadRequest(
          reply,
          "urgency must be normal or urgent",
        );
      }

      const serviceMode: ServiceMode =
        body.service_mode === undefined ||
        body.service_mode === null ||
        body.service_mode === ""
          ? "mobile"
          : (body.service_mode as ServiceMode);

      if (
        !isAllowed(
          serviceMode,
          allowedServiceModes,
        )
      ) {
        return sendBadRequest(
          reply,
          "service_mode must be mobile or shop",
        );
      }

      const paymentMethod = body.payment_method === undefined || body.payment_method === null || body.payment_method === "" ? "cash" : body.payment_method;
      if (!isAllowed(paymentMethod, ["card", "cash"] as const)) {
        return sendBadRequest(reply, "payment_method must be card or cash");
      }

      const requestedPriceStatus: PriceStatus =
        body.price_status === undefined ||
        body.price_status === null ||
        body.price_status === ""
          ? "unknown"
          : (body.price_status as PriceStatus);

      if (
        !isAllowed(
          requestedPriceStatus,
          allowedPriceStatuses,
        )
      ) {
        return sendBadRequest(
          reply,
          "price_status must be unknown, estimated, confirmed, or final",
        );
      }

      // Approved tariff snapshots are calculated by the server. Legacy
      // tow/cargo estimates may be retained as estimates but never confirmed
      // from client-supplied price/status fields.
      const pricingSelectionProvided = body.provider_listing_id !== undefined || body.pricing_service_code !== undefined || body.pricing_quantity !== undefined;
      let tariffSnapshot: { id: string; service_code: string; pricing_model: string; unit_code: string | null; currency: string; quantity: number | null; minimum_minor: number; maximum_minor: number; calculated_at: string } | null = null;
      let tariffSelectionVerified = false;
      if (pricingSelectionProvided) {
        if (typeof body.provider_listing_id !== "string" || typeof body.pricing_service_code !== "string" || body.pricing_service_code !== serviceCategory || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.provider_listing_id)) {
          return sendBadRequest(reply, "Təsdiqli tarif seçimi üçün təminatçı və sifariş kateqoriyası uyğun göstərilməlidir.");
        }
        const listing = await verifiedProviderListing(body.provider_listing_id);
        if (!listing) return sendBadRequest(reply, "Yalnız aktiv və təsdiqlənmiş təminatçı üçün qiymət hesablana bilər.");
        const { data: tariff, error: tariffError } = await readActiveApprovedTariff(body.provider_listing_id, serviceCategory);
        if (tariffError) return reply.code(503).send({ error: "Service Unavailable", message: "Təsdiqlənmiş tarif yoxlanıla bilmədi." });
        if (!tariff) return reply.code(409).send({ error: "Conflict", message: "Bu sifariş üçün təsdiqlənmiş və qüvvədə olan tarif yoxdur; təminatçının təklifini gözləyin." });
        tariffSelectionVerified = true;
        const estimate = calculateTariffEstimate(tariff as ProviderTariff, body.pricing_quantity);
        if (tariff.pricing_model !== "quote" && !estimate) return sendBadRequest(reply, "Tarif modeli üçün uyğun miqdar daxil edilməlidir.");
        if (estimate) tariffSnapshot = { id: tariff.id, service_code: tariff.service_code, pricing_model: tariff.pricing_model, unit_code: estimate.unit_code, currency: tariff.currency, quantity: estimate.quantity, minimum_minor: estimate.minimum_minor, maximum_minor: estimate.maximum_minor, calculated_at: new Date().toISOString() };
      }

      const clientOrderId =
  optionalString(
    body.client_order_id,
  );

const formVersion =
  optionalString(
    body.form_version,
  );

if (
  clientOrderId !== null &&
  clientOrderId.length > 120
) {
  return sendBadRequest(
    reply,
    "client_order_id is too long",
  );
}

const answers =
  optionalJsonArray(
    body.answers,
  );

if (answers === null) {
  return sendBadRequest(
    reply,
    "answers must be an array",
  );
}

const evidenceFiles =
  validateEvidenceFiles(
    body.evidence_files,
    customerId,
  );

if (evidenceFiles === null) {
  return sendBadRequest(
    reply,
    "evidence_files contains an invalid service-evidence path",
  );
}

      const invalidInitialEvidence =
        evidenceFiles.some((item) => {
          if (
            typeof item !== "object" ||
            item === null
          ) {
            return false;
          }

          const category =
            (
              item as Record<
                string,
                unknown
              >
            ).category;

          return (
            category === "before" ||
            category === "after"
          );
        });

      if (invalidInitialEvidence) {
        return sendBadRequest(
          reply,
          "Initial service order may only contain an optional problem photo",
        );
      }

      const latitude =
        optionalNumber(body.latitude);

      const longitude =
        optionalNumber(body.longitude);

      const requestedEstimatedPriceMin =
        optionalNumber(
          body.estimated_price_min,
        );

      const requestedEstimatedPriceMax =
        optionalNumber(
          body.estimated_price_max,
        );

      const hasRequestedEstimate = requestedEstimatedPriceMin !== null || requestedEstimatedPriceMax !== null;
      const estimatedPriceMin = tariffSnapshot
        ? tariffSnapshot.minimum_minor / 100
        : tariffSelectionVerified || serviceCategory === "mechanic_service"
          ? null
          : requestedEstimatedPriceMin;
      const estimatedPriceMax = tariffSnapshot
        ? tariffSnapshot.maximum_minor / 100
        : tariffSelectionVerified || serviceCategory === "mechanic_service"
          ? null
          : requestedEstimatedPriceMax;
      // Preserve the legacy tow/cargo estimate fields while preventing a caller
      // from promoting a payload value to a confirmed/final server price.
      const priceStatus: PriceStatus = tariffSnapshot
        ? "estimated"
        : serviceCategory === "mechanic_service" || tariffSelectionVerified
          ? "unknown"
          : hasRequestedEstimate
            ? "estimated"
            : requestedPriceStatus === "confirmed" || requestedPriceStatus === "final"
              ? "unknown"
              : requestedPriceStatus;

      const numericFields: Array<
        [string, unknown]
      > = [
        ["latitude", body.latitude],
        ["longitude", body.longitude],
        [
          "estimated_price_min",
          body.estimated_price_min,
        ],
        [
          "estimated_price_max",
          body.estimated_price_max,
        ],
      ];

      for (
        const [fieldName, rawValue]
        of numericFields
      ) {
        if (
          rawValue !== undefined &&
          rawValue !== null &&
          rawValue !== ""
        ) {
          const parsed =
            optionalNumber(rawValue);

          if (parsed === null) {
            return sendBadRequest(
              reply,
              `${fieldName} must be a valid number`,
            );
          }
        }
      }

      if (
        latitude !== null &&
        (latitude < -90 ||
          latitude > 90)
      ) {
        return sendBadRequest(
          reply,
          "latitude must be between -90 and 90",
        );
      }

      if (
        longitude !== null &&
        (longitude < -180 ||
          longitude > 180)
      ) {
        return sendBadRequest(
          reply,
          "longitude must be between -180 and 180",
        );
      }

      if (
        estimatedPriceMin !== null &&
        estimatedPriceMin < 0
      ) {
        return sendBadRequest(
          reply,
          "estimated_price_min cannot be negative",
        );
      }

      if (
        estimatedPriceMax !== null &&
        estimatedPriceMax < 0
      ) {
        return sendBadRequest(
          reply,
          "estimated_price_max cannot be negative",
        );
      }

      if (
        estimatedPriceMin !== null &&
        estimatedPriceMax !== null &&
        estimatedPriceMin >
          estimatedPriceMax
      ) {
        return sendBadRequest(
          reply,
          "estimated_price_min cannot be greater than estimated_price_max",
        );
      }

      const { data, error } =
        await supabase
          .from("service_orders")
         .insert({
  customer_id: customerId,

  client_order_id:
    clientOrderId,

  form_version:
    formVersion,

  answers:
    answers ?? [],

  evidence_files:
    evidenceFiles ?? [],

  pricing_tariff_id: tariffSnapshot?.id ?? null,
  pricing_service_code: tariffSnapshot?.service_code ?? null,
  pricing_model: tariffSnapshot?.pricing_model ?? null,
  pricing_quantity: tariffSnapshot?.quantity ?? null,
  pricing_unit_code: tariffSnapshot?.unit_code ?? null,
  pricing_currency: tariffSnapshot?.currency ?? null,
  pricing_calculated_at: tariffSnapshot?.calculated_at ?? null,

  vehicle_id:
    optionalString(
      body.vehicle_id,
    ),
            service_category:
              serviceCategory,
            service_description:
              optionalString(
                body.service_description,
              ),
            urgency,
            service_mode:
              serviceMode,
            payment_method: paymentMethod,
            address:
              optionalString(
                body.address,
              ),
            region:
              optionalString(
                body.region,
              ),
            district:
              optionalString(
                body.district,
              ),
            latitude,
            longitude,
            estimated_price_min:
              estimatedPriceMin,
            estimated_price_max:
              estimatedPriceMax,
            price_status:
              priceStatus,
            customer_note:
              optionalString(
                body.customer_note,
              ),
          })
          .select("*")
          .single();

   if (error) {
  logDiagnostic(request, "database_or_rpc", error);

  if (
    error.code === "23505" &&
    clientOrderId
  ) {
    return sendConflict(
      reply,
      "This client_order_id already exists",
    );
  }

  if (error.code === "22003") return sendBadRequest(reply, "Service order numeric value is out of range");
  return sendServerError(reply, "Service order could not be created");
}

      return reply.code(201).send({
        message:
          "Service order created successfully",
        order: data,
      });
    },
  );

    /*
   * ==========================================================
   * POST /service-orders/:orderId/discover-providers
   *
   * Customer öz pending sifarişi üçün uyğun providerləri tapır.
   * Məsafə browser-dən qəbul edilmir.
   * Distance + radius + location freshness DB tərəfində hesablanır.
   * ==========================================================
   */

  app.post(
    "/service-orders/:orderId/discover-providers",
    {
      preValidation: validateServiceOrderRequest,
      preHandler: requireAuth,
    },
    async (request, reply) => {
      const customerId =
        getAuthenticatedUserId(request);

      const params =
        request.params as {
          orderId?: string;
        };

      if (
        !isNonEmptyString(
          params.orderId,
        )
      ) {
        return sendBadRequest(
          reply,
          "orderId is required",
        );
      }

      /*
       * --------------------------------------------------------
       * Sifarişi yalnız onun sahibi discovery edə bilər.
       * --------------------------------------------------------
       */

      const {
        data: order,
        error: orderError,
      } = await supabase
        .from("service_orders")
       .select(
  "id, customer_id, status, service_category, service_mode, latitude, longitude",
)
        .eq(
          "id",
          params.orderId,
        )
        .single();

      if (
        orderError ||
        !order
      ) {
        return sendNotFound(
          reply,
          "Service order not found",
        );
      }

      if (
        order.customer_id !==
        customerId
      ) {
        return sendForbidden(
          reply,
          "You are not allowed to discover providers for this service order",
        );
      }

      if (!admitResource(app, request, reply, "discover", order.id)) return;

      /*
       * --------------------------------------------------------
       * Discovery yalnız pending sifariş üçündür.
       * --------------------------------------------------------
       */

      if (
        order.status !==
        "pending"
      ) {
        return sendConflict(
          reply,
          "Providers can only be discovered for pending service orders",
        );
      }

      /*
       * --------------------------------------------------------
       * Mövcud service_category və service_mode yoxlanılır.
       * --------------------------------------------------------
       */

      if (
        !isAllowed(
          order.service_category,
          allowedCategories,
        )
      ) {
        return sendConflict(
          reply,
          "Service category is not supported for provider discovery",
        );
      }

      if (
        !isAllowed(
          order.service_mode,
          allowedServiceModes,
        )
      ) {
        return sendConflict(
          reply,
          "Service mode is not supported for provider discovery",
        );
      }

      /*
       * --------------------------------------------------------
       * Order koordinatları mütləq olmalıdır.
       * Browser discovery zamanı yeni koordinat göndərmir.
       * Sifarişdə əvvəlcədən saxlanmış koordinatlar istifadə olunur.
       * --------------------------------------------------------
       */

      const latitude =
        optionalNumber(
          order.latitude,
        );

      const longitude =
        optionalNumber(
          order.longitude,
        );

      if (
        latitude === null ||
        longitude === null
      ) {
        return sendConflict(
          reply,
          "Service order location is required for provider discovery",
        );
      }

      if (
        latitude < -90 ||
        latitude > 90
      ) {
        return sendConflict(
          reply,
          "Service order latitude is invalid",
        );
      }

      if (
        longitude < -180 ||
        longitude > 180
      ) {
        return sendConflict(
          reply,
          "Service order longitude is invalid",
        );
      }

      /*
       * --------------------------------------------------------
       * A-USTA service mapping.
       *
       * mechanic_service + mobile -> mechanic_mobile
       * mechanic_service + shop   -> mechanic_shop
       * tow_service               -> tow
       * cargo_service             -> cargo
       * --------------------------------------------------------
       */

      const serviceCategory =
        order.service_category as ServiceCategory;

      const serviceMode =
        order.service_mode as ServiceMode;

      const requiredServiceType =
        expectedProviderServiceType(
          serviceCategory,
          serviceMode,
        );

      const providerType =
        expectedProviderType(
          serviceCategory,
          serviceMode,
        );

      /*
       * --------------------------------------------------------
       * Təhlükəsiz DB discovery.
       *
       * RPC özü:
       * - active provider
       * - active service
       * - service_type
       * - GPS freshness
       * - radius
       * - server-side distance
       * yoxlamalarını edir.
       * --------------------------------------------------------
       */

      const {
        data: providers,
        error: discoveryError,
      } = await supabase.rpc(
        "find_matching_providers",
        {
          p_service_type:
            requiredServiceType,

          p_order_latitude:
            latitude,

          p_order_longitude:
            longitude,

          p_limit: 10,
        },
      );

      if (discoveryError) {
        logDiagnostic(request, "database_or_rpc", discoveryError);

        return sendServerError(
          reply,
          "Matching providers could not be discovered",
        );
      }

      /*
       * --------------------------------------------------------
       * RPC minimal məlumat qaytarır.
       * Hələ assignment yaradılmır.
       * --------------------------------------------------------
       */

      const discoveredMatches = (providers ?? []) as MatchingProvider[];
      const eligibleMatches = await filterEligibleMatches(request, reply, discoveredMatches, providerType, requiredServiceType, order.customer_id);
      if (!eligibleMatches) return;

     const matches =
  eligibleMatches.map(
    (provider) => ({
            provider_id:
              provider.provider_id,

            provider_type:
              provider.provider_type,

            service_type:
              provider.service_type,

            distance_km:
              provider.distance_km,

            service_radius_km:
              provider.service_radius_km,
          }),
        );

      return reply.send({
        order_id:
          order.id,

        service_category:
          serviceCategory,

        service_mode:
          serviceMode,

        required_service_type:
          requiredServiceType,

        provider_type:
          providerType,

        match_count:
          matches.length,

        providers:
          matches,
      });
    },
  );


   /*
   * ==========================================================
   * POST /service-orders/:orderId/dispatch
   *
   * Customer-in pending sifarişi üçün uyğun providerləri tapır
   * və onlara avtomatik "offered" assignment yaradır.
   *
   * Təhlükəsizlik:
   * - yalnız sifariş sahibi dispatch edə bilər
   * - yalnız pending sifariş dispatch edilə bilər
   * - order koordinatları serverdə saxlanmış məlumatdan götürülür
   * - provider məsafəsi DB tərəfindən hesablanır
   * - client provider_id və distance_km göndərmir
   * - UNIQUE(order_id, provider_id) duplicate offer-i qoruyur
   * ==========================================================
   */

  app.post(
    "/service-orders/:orderId/dispatch",
    {
      preValidation: validateServiceOrderRequest,
      preHandler: requireAuth,
    },
    async (request, reply) => {
      const customerId =
        getAuthenticatedUserId(request);

      const params =
        request.params as {
          orderId?: string;
        };

      if (
        !isNonEmptyString(
          params.orderId,
        )
      ) {
        return sendBadRequest(
          reply,
          "orderId is required",
        );
      }

      /*
       * --------------------------------------------------------
       * Sifarişi yüklə.
       * --------------------------------------------------------
       */

      const {
        data: order,
        error: orderError,
      } = await supabase
        .from("service_orders")
        .select(
          "id, customer_id, status, service_category, service_mode, latitude, longitude",
        )
        .eq(
          "id",
          params.orderId,
        )
        .single();

      if (
        orderError ||
        !order
      ) {
        return sendNotFound(
          reply,
          "Service order not found",
        );
      }

      /*
       * --------------------------------------------------------
       * Customer ownership.
       * --------------------------------------------------------
       */

      if (
        order.customer_id !==
        customerId
      ) {
        return sendForbidden(
          reply,
          "You are not allowed to dispatch this service order",
        );
      }

      if (!admitResource(app, request, reply, "dispatch", order.id)) return;

      /*
       * --------------------------------------------------------
       * Yalnız pending sifariş.
       * --------------------------------------------------------
       */

      if (
        order.status !==
        "pending"
      ) {
        return sendConflict(
          reply,
          "Only pending service orders can be dispatched",
        );
      }

      /*
       * --------------------------------------------------------
       * Service category / mode yoxlaması.
       * --------------------------------------------------------
       */

      if (
        !isAllowed(
          order.service_category,
          allowedCategories,
        )
      ) {
        return sendConflict(
          reply,
          "Service category is not supported for provider dispatch",
        );
      }

      if (
        !isAllowed(
          order.service_mode,
          allowedServiceModes,
        )
      ) {
        return sendConflict(
          reply,
          "Service mode is not supported for provider dispatch",
        );
      }

      /*
       * --------------------------------------------------------
       * Sifariş koordinatları.
       * --------------------------------------------------------
       */

      const latitude =
        optionalNumber(
          order.latitude,
        );

      const longitude =
        optionalNumber(
          order.longitude,
        );

      if (
        latitude === null ||
        longitude === null
      ) {
        return sendConflict(
          reply,
          "Service order location is required for provider dispatch",
        );
      }

      if (
        latitude < -90 ||
        latitude > 90
      ) {
        return sendConflict(
          reply,
          "Service order latitude is invalid",
        );
      }

      if (
        longitude < -180 ||
        longitude > 180
      ) {
        return sendConflict(
          reply,
          "Service order longitude is invalid",
        );
      }

      /*
       * --------------------------------------------------------
       * A-USTA service mapping.
       * --------------------------------------------------------
       */

      const serviceCategory =
        order.service_category as ServiceCategory;

      const serviceMode =
        order.service_mode as ServiceMode;

      const requiredServiceType =
        expectedProviderServiceType(
          serviceCategory,
          serviceMode,
        );

      /*
       * --------------------------------------------------------
       * Provider discovery.
       *
       * RPC server-side olaraq:
       * - provider active
       * - service active
       * - role/service uyğunluğu
       * - GPS freshness
       * - service radius
       * - real distance
       * yoxlayır.
       * --------------------------------------------------------
       */

      const {
        data: discoveredProviders,
        error: discoveryError,
      } = await supabase.rpc(
        "find_matching_providers",
        {
          p_service_type:
            requiredServiceType,

          p_order_latitude:
            latitude,

          p_order_longitude:
            longitude,

          p_limit: 10,
        },
      );

      if (discoveryError) {
        logDiagnostic(request, "database_or_rpc", discoveryError);

        return sendServerError(
          reply,
          "Matching providers could not be discovered for dispatch",
        );
      }

      const discovered = (discoveredProviders ?? []) as MatchingProvider[];
      const providers = await filterEligibleMatches(request, reply, discovered, expectedProviderType(serviceCategory, serviceMode), requiredServiceType, order.customer_id);
      if (!providers) return;

      /*
       * --------------------------------------------------------
       * Heç bir uyğun provider yoxdur.
       *
       * Bu server xətası deyil.
       * --------------------------------------------------------
       */

      if (
        providers.length === 0
      ) {
        return reply.send({
          message:
            "No matching providers are currently available",

          order_id:
            order.id,

          required_service_type:
            requiredServiceType,

          discovered_count: discovered.length,

          offered_count: 0,

          skipped_count: discovered.length,

          assignments: [],
        });
      }

      /*
       * --------------------------------------------------------
       * Hər provider üçün offered assignment yarat.
       *
       * distance_km DB discovery nəticəsindən gəlir.
       * Client bu dəyəri idarə etmir.
       *
       * UNIQUE(order_id, provider_id) DB constraint-i
       * duplicate offer-ləri bloklayır.
       * --------------------------------------------------------
       */

      const createdAssignments = [];

      let skippedCount = 0;

      for (
        const provider of providers
      ) {
        const {
          data: assignment,
          error: assignmentError,
        } = await supabase
          .from(
            "service_order_assignments",
          )
          .insert({
            order_id:
              order.id,

            provider_id:
              provider.provider_id,

            provider_type:
              provider.provider_type,

            status:
              "offered",

            distance_km:
              provider.distance_km,
          })
          .select("*")
          .single();

        /*
         * ------------------------------------------------------
         * 23505 = duplicate key.
         *
         * Eyni order/provider artıq mövcuddursa bütün dispatch
         * dayandırılmır. Provider skip edilir.
         * ------------------------------------------------------
         */

        if (assignmentError) {
          if (
            assignmentError.code ===
            "23505"
          ) {
            skippedCount += 1;

            continue;
          }

          logDiagnostic(request, "database_or_rpc", assignmentError);

          return rpcFailure(reply, assignmentError, "Provider assignment could not be created during dispatch");
        }

        if (assignment) {
          createdAssignments.push(
            assignment,
          );
        }
      }

      /*
       * --------------------------------------------------------
       * Dispatch nəticəsi.
       * --------------------------------------------------------
       */

      return reply.send({
        message:
          "Service order dispatched successfully",

        order_id:
          order.id,

        required_service_type:
          requiredServiceType,

        discovered_count:
          providers.length,

        offered_count:
          createdAssignments.length,

        skipped_count:
          skippedCount + (discovered.length - providers.length),

        assignments:
          createdAssignments,
      });
    },
  );
  

  /*
   * ==========================================================
   * POST /service-orders/:orderId/assignments
   * Customer provider-ə sifariş təklif edir.
   * ==========================================================
   */

  app.post(
    "/service-orders/:orderId/assignments",
    {
      preValidation: validateServiceOrderRequest,
      preHandler: requireAuth,
    },
    async (request, reply) => {
      const customerId =
        getAuthenticatedUserId(request);

      const params =
        request.params as {
          orderId?: string;
        };

      const body =
        (request.body ?? {}) as AssignmentBody;

      if (
        !isNonEmptyString(
          params.orderId,
        )
      ) {
        return sendBadRequest(
          reply,
          "orderId is required",
        );
      }

      if (
        !isNonEmptyString(
          body.provider_id,
        )
      ) {
        return sendBadRequest(
          reply,
          "provider_id is required",
        );
      }

      if (
        !isAllowed(
          body.provider_type,
          allowedProviderTypes,
        )
      ) {
        return sendBadRequest(
          reply,
          "provider_type must be mechanic, shop, tow, or cargo",
        );
      }

      const providerId =
        body.provider_id.trim();

      const providerType =
        body.provider_type;

      const distanceKm =
        optionalNumber(
          body.distance_km,
        );

      if (
        body.distance_km !==
          undefined &&
        body.distance_km !== null &&
        body.distance_km !== "" &&
        distanceKm === null
      ) {
        return sendBadRequest(
          reply,
          "distance_km must be a valid number",
        );
      }

      if (
        distanceKm !== null &&
        distanceKm < 0
      ) {
        return sendBadRequest(
          reply,
          "distance_km cannot be negative",
        );
      }

      const {
        data: order,
        error: orderError,
      } = await supabase
        .from("service_orders")
        .select(
          "id, status, customer_id, service_category, service_mode",
        )
        .eq(
          "id",
          params.orderId,
        )
        .single();

      if (
        orderError ||
        !order
      ) {
        return sendNotFound(
          reply,
          "Service order not found",
        );
      }

      if (
        order.customer_id !==
        customerId
      ) {
        return sendForbidden(
          reply,
          "You are not allowed to assign providers to this service order",
        );
      }

      if (!admitResource(app, request, reply, "assignment", order.id)) return;

      if (
        order.status !==
        "pending"
      ) {
        return sendConflict(
          reply,
          "Assignments can only be created for pending service orders",
        );
      }

      const eligibleRole = await requireProviderEligibility(request, reply, providerId);
      if (!eligibleRole) return;
      if (eligibleRole !== providerType) {
        return sendConflict(reply, "Provider type does not match provider profile role");
      }

      const serviceCategory =
        order.service_category as ServiceCategory;

      const serviceMode =
        order.service_mode as ServiceMode;

      if (
        !isAllowed(
          serviceCategory,
          allowedCategories,
        )
      ) {
        return sendConflict(
          reply,
          "Service category is not supported for provider assignment",
        );
      }

      if (
        !isAllowed(
          serviceMode,
          allowedServiceModes,
        )
      ) {
        return sendConflict(
          reply,
          "Service mode is not supported for provider assignment",
        );
      }

      const expectedType =
        expectedProviderType(
          serviceCategory,
          serviceMode,
        );

      if (
        providerType !==
        expectedType
      ) {
        return sendConflict(
          reply,
          "Provider type is not compatible with this service order",
        );
      }

      const {
        data: existingAssignment,
        error: existingError,
      } = await supabase
        .from(
          "service_order_assignments",
        )
        .select("id, status")
        .eq(
          "order_id",
          params.orderId,
        )
        .eq(
          "provider_id",
          providerId,
        )
        .maybeSingle();

      if (existingError) {
        logDiagnostic(request, "database_or_rpc", existingError);

        return sendServerError(
          reply,
          "Existing assignment could not be checked",
        );
      }

      if (
        existingAssignment
      ) {
        return reply.code(409).send({
          error: "Conflict",
          message:
            "This provider has already been assigned to this order",
          assignment:
            existingAssignment,
        });
      }

      const {
        data: assignment,
        error: assignmentError,
      } = await supabase
        .from(
          "service_order_assignments",
        )
        .insert({
          order_id:
            params.orderId,
          provider_id:
            providerId,
          provider_type:
            providerType,
          status: "offered",
          distance_km:
            distanceKm,
        })
        .select("*")
        .single();

      if (assignmentError) {
        logDiagnostic(request, "database_or_rpc", assignmentError);

        return rpcFailure(reply, assignmentError, "Service order assignment could not be created");
      }

      return reply.code(201).send({
        message:
          "Service order offered to provider successfully",
        assignment,
      });
    },
  );


     /*
   * ==========================================================
   * PATCH /provider/location
   *
   * Aktiv provider öz cari GPS mövqeyini yeniləyir.
   *
   * Təhlükəsizlik:
   * - requireAuth tələb olunur
   * - provider_id request body-dən qəbul edilmir
   * - provider ID authenticated JWT session-dan götürülür
   * - yalnız aktiv provider rolları GPS yeniləyə bilər
   * ==========================================================
   */

  app.patch(
    "/provider/location",
    {
      preValidation: validateServiceOrderRequest,
      preHandler: requireAuth,
    },
    async (request, reply) => {
      const providerUserId =
        getAuthenticatedUserId(
          request,
        );

      const body =
        (request.body ?? {}) as {
          latitude?: unknown;
          longitude?: unknown;
        };

      /*
       * --------------------------------------------------------
       * Latitude tələb olunur.
       * --------------------------------------------------------
       */

      if (
        body.latitude === undefined ||
        body.latitude === null ||
        body.latitude === ""
      ) {
        return sendBadRequest(
          reply,
          "latitude is required",
        );
      }

      /*
       * --------------------------------------------------------
       * Longitude tələb olunur.
       * --------------------------------------------------------
       */

      if (
        body.longitude === undefined ||
        body.longitude === null ||
        body.longitude === ""
      ) {
        return sendBadRequest(
          reply,
          "longitude is required",
        );
      }

      /*
       * --------------------------------------------------------
       * GPS dəyərlərini number-a çevir.
       * --------------------------------------------------------
       */

      const latitude =
        optionalNumber(
          body.latitude,
        );

      const longitude =
        optionalNumber(
          body.longitude,
        );

      if (
        latitude === null
      ) {
        return sendBadRequest(
          reply,
          "latitude must be a valid number",
        );
      }

      if (
        longitude === null
      ) {
        return sendBadRequest(
          reply,
          "longitude must be a valid number",
        );
      }

      /*
       * --------------------------------------------------------
       * Latitude diapazonu.
       * --------------------------------------------------------
       */

      if (
        latitude < -90 ||
        latitude > 90
      ) {
        return sendBadRequest(
          reply,
          "latitude must be between -90 and 90",
        );
      }

      /*
       * --------------------------------------------------------
       * Longitude diapazonu.
       * --------------------------------------------------------
       */

      if (
        longitude < -180 ||
        longitude > 180
      ) {
        return sendBadRequest(
          reply,
          "longitude must be between -180 and 180",
        );
      }

      const providerRole = await requireProviderEligibility(request, reply, providerUserId);
      if (!providerRole) return;

      if (!admitResource(app, request, reply, "location", providerUserId)) return;

      /*
       * --------------------------------------------------------
       * GPS freshness vaxtı server tərəfindən yaradılır.
       *
       * Client location_updated_at göndərə bilmir.
       * --------------------------------------------------------
       */

      const locationUpdatedAt =
        new Date().toISOString();

      /*
       * --------------------------------------------------------
       * Provider-in öz profilində GPS məlumatını yenilə.
       * --------------------------------------------------------
       */

      const {
        data: updatedProvider,
        error: updateError,
      } = await supabase
        .from(
          "profiles",
        )
        .update({
          latitude,
          longitude,
          location_updated_at:
            locationUpdatedAt,
        })
        .eq(
          "id",
          providerUserId,
        )
        .select(
          "id, role, is_active, latitude, longitude, location_updated_at, service_radius_km",
        )
        .single();

      if (
        updateError ||
        !updatedProvider
      ) {
        logDiagnostic(request, "database_or_rpc", updateError);

        return sendServerError(
          reply,
          "Provider location could not be updated",
        );
      }

      /*
       * --------------------------------------------------------
       * Uğurlu cavab.
       * --------------------------------------------------------
       */

      return reply.send({
        message:
          "Provider location updated successfully",

        provider:
          updatedProvider,
      });
    },
  );
  

    /*
   * ==========================================================
   * PATCH /service-order-assignments/:assignmentId/accept
   *
   * Provider offered assignment-i atomik şəkildə qəbul edir.
   *
   * Order + winning assignment + losing offers
   * PostgreSQL daxilində eyni transaction ilə dəyişdirilir.
   * ==========================================================
   */

  app.patch(
    "/service-order-assignments/:assignmentId/accept",
    {
      preValidation: validateServiceOrderRequest,
      preHandler: requireAuth,
    },
    async (request, reply) => {
      const providerUserId =
        getAuthenticatedUserId(
          request,
        );

      const params =
        request.params as {
          assignmentId?: string;
        };

      if (
        !isNonEmptyString(
          params.assignmentId,
        )
      ) {
        return sendBadRequest(
          reply,
          "assignmentId is required",
        );
      }

      const eligibleRole = await requireProviderEligibility(request, reply, providerUserId);
      if (!eligibleRole) return;

      /*
       * --------------------------------------------------------
       * Atomik DB əməliyyatı.
       *
       * provider_id request body-dən götürülmür.
       * Authenticated JWT-dən alınır.
       * --------------------------------------------------------
       */

      const {
        data: acceptResults,
        error: acceptError,
      } = await supabase.rpc(
        "accept_service_order_assignment_atomic",
        {
          p_assignment_id:
            params.assignmentId,

          p_provider_id:
            providerUserId,
        },
      );

      if (acceptError) {
        logDiagnostic(request, "database_or_rpc", acceptError);
        if (["PT001", "PT002", "PT003", "PT004"].includes(String(acceptError.code))) {
          return rpcFailure(reply, acceptError, "Service order assignment could not be accepted");
        }
        return sendServerError(reply, "Service order assignment could not be accepted");
      }

      const acceptResult =
        acceptResults?.[0];

      if (!acceptResult) {
        return sendServerError(
          reply,
          "Atomic accept returned no result",
        );
      }

      /*
       * --------------------------------------------------------
       * RPC nəticələrini HTTP cavablarına çevir.
       * --------------------------------------------------------
       */

      switch (
        acceptResult.result
      ) {
        case "assignment_not_found":
          return sendNotFound(
            reply,
            "Service order assignment not found",
          );

        case "forbidden":
          return sendForbidden(
            reply,
            "You are not allowed to accept this assignment",
          );

        case "assignment_not_offered":
          return sendConflict(
            reply,
            "Only offered assignments can be accepted",
          );

        case "order_not_found":
          return sendNotFound(
            reply,
            "Service order not found",
          );

        case "order_not_pending":
          return sendConflict(
            reply,
            "This service order is no longer available for acceptance",
          );

        case "accepted":
          break;

        default:
          logDiagnostic(request, "unexpected_internal", undefined);

          return sendServerError(
            reply,
            "Unexpected service order acceptance result",
          );
      }

      /*
       * --------------------------------------------------------
       * Transaction uğurla bitdikdən sonra aktual order və
       * winning assignment məlumatını qaytar.
       * --------------------------------------------------------
       */

      const [
        orderResult,
        assignmentResult,
      ] = await Promise.all([
        supabase
          .from(
            "service_orders",
          )
          .select("*")
          .eq(
            "id",
            acceptResult.order_id,
          )
          .single(),

        supabase
          .from(
            "service_order_assignments",
          )
          .select("*")
          .eq(
            "id",
            acceptResult.assignment_id,
          )
          .single(),
      ]);

      if (
        orderResult.error ||
        !orderResult.data
      ) {
        logDiagnostic(request, "database_or_rpc", orderResult.error);

        return sendServerError(
          reply,
          "Accepted service order could not be loaded",
        );
      }

      if (
        assignmentResult.error ||
        !assignmentResult.data
      ) {
        logDiagnostic(request, "database_or_rpc", assignmentResult.error);

        return sendServerError(
          reply,
          "Accepted assignment could not be loaded",
        );
      }

      return reply.send({
        message:
          "Service order accepted successfully",

        order:
          orderResult.data,

        assignment:
          assignmentResult.data,
      });
    },
  );
  
  /*
 * ==========================================================
 * PATCH /service-order-assignments/:assignmentId/price-offer
 * Provider qəbul etdiyi sifariş üçün qiymət təklif edir.
 *
 * A-USTA hesablayıcısının qiymət aralığı:
 * estimated_price_min → estimated_price_max
 *
 * Provider öz qiymətini:
 * proposed_price
 *
 * kimi təqdim edir.
 * ==========================================================
 */

app.patch(
  "/service-order-assignments/:assignmentId/price-offer",
  {
    preValidation: validateServiceOrderRequest,
      preHandler: requireAuth,
  },
  async (request, reply) => {
    const providerUserId =
      getAuthenticatedUserId(
        request,
      );

    const params =
      request.params as {
        assignmentId?: string;
      };

    const body =
      request.body as {
        proposed_price?: unknown;
      };

    if (
      !isNonEmptyString(
        params.assignmentId,
      )
    ) {
      return sendBadRequest(
        reply,
        "assignmentId is required",
      );
    }

    const proposedPrice =
      Number(
        body?.proposed_price,
      );

    if (
      !Number.isFinite(
        proposedPrice,
      ) ||
      proposedPrice < 0
    ) {
      return sendBadRequest(
        reply,
        "proposed_price must be a non-negative number",
      );
    }

    const {
      data: assignment,
      error: assignmentError,
    } = await supabase
      .from(
        "service_order_assignments",
      )
      .select("*")
      .eq(
        "id",
        params.assignmentId,
      )
      .single();

    if (
      assignmentError ||
      !assignment
    ) {
      return sendNotFound(
        reply,
        "Service order assignment not found",
      );
    }

    if (
      assignment.provider_id !==
      providerUserId
    ) {
      return sendForbidden(
        reply,
        "You are not allowed to offer a price for this assignment",
      );
    }

    const eligibleRole = await requireProviderEligibility(request, reply, providerUserId);
    if (!eligibleRole) return;

      if (!admitResource(app, request, reply, "pricing", assignment.id)) return;

    if (
      assignment.status !==
      "accepted"
    ) {
      return sendConflict(
        reply,
        "Price can only be offered for an accepted assignment",
      );
    }

    const {
      data: order,
      error: orderError,
    } = await supabase
      .from("service_orders")
      .select("*")
      .eq(
        "id",
        assignment.order_id,
      )
      .single();

    if (
      orderError ||
      !order
    ) {
      return sendNotFound(
        reply,
        "Service order not found",
      );
    }

    if (
      order.status !==
      "accepted"
    ) {
      return sendConflict(
        reply,
        "Price can only be offered for an accepted service order",
      );
    }

    if (
      order.price_status ===
      "confirmed" ||
      order.price_status ===
      "final"
    ) {
      return sendConflict(
        reply,
        "The service price has already been confirmed",
      );
    }

    if (order.price_status === "offered") {
      return sendConflict(reply, "A provider price is already awaiting the customer's decision");
    }

    const { data: updatedOrder, error: updateError } = await supabase.rpc(
      "austa_p2c_price_transition", {
        p_order_id: order.id, p_assignment_id: assignment.id, p_actor_id: providerUserId,
        p_action: "offer", p_price: proposedPrice, p_expected: priceSnapshot(order),
      });

    if (
      updateError ||
      !updatedOrder
    ) {
      logDiagnostic(request, "database_or_rpc", updateError);

      return rpcFailure(reply, updateError, "Provider price offer could not be saved");
    }

    return reply.send({
      message:
        "Price offered successfully",

      price: {
        estimated_price_min:
          updatedOrder.estimated_price_min,

        estimated_price_max:
          updatedOrder.estimated_price_max,

        proposed_price:
          updatedOrder.proposed_price,

        price_status:
          updatedOrder.price_status,

        price_offered_at:
          updatedOrder.price_offered_at,
      },

      order:
        updatedOrder,
    });
  },
);

  /*
   * ==========================================================
   * PATCH /service-order-assignments/:assignmentId/reject
   * Provider sifarişi rədd edir.
   * ==========================================================
   */

  app.patch(
    "/service-order-assignments/:assignmentId/reject",
    {
      preValidation: validateServiceOrderRequest,
      preHandler: requireAuth,
    },
    async (request, reply) => {
      const providerUserId =
        getAuthenticatedUserId(
          request,
        );

      const params =
        request.params as {
          assignmentId?: string;
        };

      if (
        !isNonEmptyString(
          params.assignmentId,
        )
      ) {
        return sendBadRequest(
          reply,
          "assignmentId is required",
        );
      }

      const {
        data: assignment,
        error: assignmentError,
      } = await supabase
        .from(
          "service_order_assignments",
        )
        .select("*")
        .eq(
          "id",
          params.assignmentId,
        )
        .single();

      if (
        assignmentError ||
        !assignment
      ) {
        return sendNotFound(
          reply,
          "Service order assignment not found",
        );
      }

      if (
        assignment.provider_id !==
        providerUserId
      ) {
        return sendForbidden(
          reply,
          "You are not allowed to reject this assignment",
        );
      }

      // Declining an offer only releases the provider's own assignment; KYC is not required.
      const providerRole = await requireProviderEligibility(request, reply, providerUserId, { requireKyc: false });
      if (!providerRole) return;

      if (!admitResource(app, request, reply, "lifecycle", assignment.id)) return;

      if (
        assignment.status !==
        "offered"
      ) {
        return sendConflict(
          reply,
          "Only offered assignments can be rejected",
        );
      }

      const {
        data: rejectedAssignment,
        error: rejectError,
      } = await supabase
        .from(
          "service_order_assignments",
        )
        .update({
          status: "rejected",
          rejected_at:
            new Date().toISOString(),
        })
        .eq(
          "id",
          params.assignmentId,
        )
        .eq(
          "provider_id",
          providerUserId,
        )
        .eq(
          "status",
          "offered",
        )
        .select("*")
        .single();

      if (
        rejectError ||
        !rejectedAssignment
      ) {
        logDiagnostic(request, "database_or_rpc", rejectError);

        return sendConflict(
          reply,
          "Service order assignment could not be rejected",
        );
      }

      return reply.send({
        message:
          "Service order assignment rejected successfully",
        assignment:
          rejectedAssignment,
      });
    },
  );

  /*
   * ==========================================================
   * GET /service-order-assignments
   * Provider özünə təklif / təyin edilmiş sifarişləri görür.
   * Offered assignment-lər də qaytarılır ki, provider onları
   * qəbul və ya rədd edə bilsin.
   * ==========================================================
   */

  app.get(
    "/service-order-assignments",
    {
      preValidation: validateServiceOrderRequest,
      preHandler: requireAuth,
    },
    async (request, reply) => {
      const providerUserId =
        getAuthenticatedUserId(request);

      const eligibleRole = await requireProviderEligibility(request, reply, providerUserId);
      if (!eligibleRole) return;

      const {
        data: assignments,
        error: assignmentsError,
      } = await supabase
        .from("service_order_assignments")
        .select(
          "id, order_id, provider_id, provider_type, status, distance_km, offered_at, accepted_at, rejected_at, completed_at, created_at, updated_at",
        )
        .eq("provider_id", providerUserId)
        .order("created_at", {
          ascending: false,
        });

      if (assignmentsError) {
        logDiagnostic(request, "database_or_rpc", assignmentsError);

        return sendServerError(
          reply,
          "Provider assignments could not be loaded",
        );
      }

      const providerAssignments =
        (assignments ?? []).filter((assignment) => assignment.provider_type === eligibleRole);

      if (providerAssignments.length === 0) {
        return reply.send({
          assignments: [],
        });
      }

      const orderIds = [
        ...new Set(
          providerAssignments.map(
            (assignment) => assignment.order_id,
          ),
        ),
      ];

      const {
        data: orders,
        error: ordersError,
      } = await supabase
        .from("service_orders")
        .select("*")
        .in("id", orderIds);

      if (ordersError) {
        logDiagnostic(request, "database_or_rpc", ordersError);

        return sendServerError(
          reply,
          "Assigned service orders could not be loaded",
        );
      }

      const orderById = new Map(
        (orders ?? []).map((order) => [
          order.id,
          order,
        ]),
      );

      const enrichedAssignments =
        providerAssignments.filter((assignment) => {
          const order = orderById.get(assignment.order_id);
          return !!order && isAllowed(order.service_category, allowedCategories) && isAllowed(order.service_mode, allowedServiceModes) && expectedProviderType(order.service_category as ServiceCategory, order.service_mode as ServiceMode) === eligibleRole;
        }).map(
          (assignment) => ({
            ...assignment,
            order:
              orderById.get(
                assignment.order_id,
              ) ?? null,
          }),
        );

      let assignmentsWithEvidence: typeof enrichedAssignments;
      try {
        assignmentsWithEvidence = await mapReadsBounded(enrichedAssignments, 4, async (assignment) => ({
          ...assignment,
          order: assignment.order ? await attachEvidenceUrls(assignment.order) : null,
        }));
      } catch (e) {
        logDiagnostic(request, "database_or_rpc", e);
        return sendServerError(reply, "Service order evidence could not be authorized");
      }

      return reply.send({
        assignments: assignmentsWithEvidence,
      });
    },
  );

  /*
   * ==========================================================
   * POST /service-order-assignments/:assignmentId/evidence/:stage
   * Assigned provider BEFORE / AFTER photo yükləyir.
   * BEFORE: order accepted olarkən.
   * AFTER: order in_progress olarkən.
   * ==========================================================
   */

  app.post(
    "/service-order-assignments/:assignmentId/evidence/:stage",
    {
      preValidation: validateServiceOrderRequest,
      preHandler: requireAuth,
    },
    async (request, reply) => {
      const providerUserId =
        getAuthenticatedUserId(
          request,
        );

      const params =
        request.params as {
          assignmentId?: string;
          stage?: string;
        };

      if (
        !isNonEmptyString(
          params.assignmentId,
        )
      ) {
        return sendBadRequest(
          reply,
          "assignmentId is required",
        );
      }

      if (
        params.stage !== "before" &&
        params.stage !== "after"
      ) {
        return sendBadRequest(
          reply,
          "stage must be before or after",
        );
      }

      const stage =
        params.stage as
          | "before"
          | "after";

      const {
        data: assignment,
        error: assignmentError,
      } = await supabase
        .from(
          "service_order_assignments",
        )
        .select("*")
        .eq(
          "id",
          params.assignmentId,
        )
        .single();

      if (
        assignmentError ||
        !assignment
      ) {
        return sendNotFound(
          reply,
          "Service order assignment not found",
        );
      }

      if (
        assignment.provider_id !==
        providerUserId
      ) {
        return sendForbidden(
          reply,
          "You are not allowed to upload evidence for this assignment",
        );
      }

      const eligibleRole = await requireProviderEligibility(request, reply, providerUserId);
      if (!eligibleRole) return;

      if (!admitResource(app, request, reply, "upload", assignment.id)) return;
      if (await managedUpload(request,reply,providerUserId,assignment.id,stage)) return;

    if (
  stage === "before" &&
  assignment.status !==
    "accepted"
) {
  return sendConflict(
    reply,
    "BEFORE photo can only be uploaded for an accepted assignment",
  );
}

if (
  stage === "after" &&
  assignment.status !==
    "in_progress"
) {
  return sendConflict(
    reply,
    "AFTER photo can only be uploaded for an in-progress assignment",
  );
}

      const {
        data: order,
        error: orderError,
      } = await supabase
        .from("service_orders")
        .select(
          "id, customer_id, client_order_id, status, evidence_files",
        )
        .eq(
          "id",
          assignment.order_id,
        )
        .single();

      if (
        orderError ||
        !order
      ) {
        return sendNotFound(
          reply,
          "Service order not found",
        );
      }

      if (
        stage === "before" &&
        order.status !== "accepted"
      ) {
        return sendConflict(
          reply,
          "BEFORE photo can only be uploaded before the service starts",
        );
      }

      if (
        stage === "after" &&
        order.status !==
          "in_progress"
      ) {
        return sendConflict(
          reply,
          "AFTER photo can only be uploaded while the service is in progress",
        );
      }

      let file: import("@fastify/multipart").MultipartFile | undefined;
      let buffer: Buffer | undefined;
      let extension: string | null = null;
      try {
        // Consume the complete bounded multipart envelope before Storage work.
        // request.file() alone returns its first file without validating trailing
        // parts/fields. Admission slots are already held before this iterator.
        for await (const part of request.parts({ limits: admissionPolicy.multipart })) {
          if (part.type !== "file" || file) return sendBadRequest(reply, "Only one photo file is allowed");
          file = part;
          extension = safeFileExtension(file.mimetype);
          if (!extension) return sendBadRequest(reply, "Only JPEG, PNG, or WEBP photos are allowed");
          buffer = await file.toBuffer();
        }
      } catch (error) {
        logDiagnostic(request, "storage", error);
        return sendBadRequest(reply, "Photo could not be read or exceeds the upload limit");
      }
      if (!file || !buffer || !extension) return sendBadRequest(reply, "Photo file is required");

      if (buffer.length === 0) {
        return sendBadRequest(
          reply,
          "Photo file is empty",
        );
      }

      if (
        buffer.length >
        10 * 1024 * 1024
      ) {
        return sendBadRequest(
          reply,
          "Photo cannot exceed 10 MB",
        );
      }

      const orderFolder =
        isNonEmptyString(
          order.client_order_id,
        )
          ? order.client_order_id
              .trim()
              .replace(
                /[^a-zA-Z0-9_-]/g,
                "_",
              )
          : order.id;

      const storagePath =
        `${order.customer_id}/${orderFolder}/${stage}/${Date.now()}-${randomUUID()}.${extension}`;

      const {
        error: uploadError,
      } = await supabase.storage
        .from("service-evidence")
        .upload(
          storagePath,
          buffer,
          {
            contentType:
              file.mimetype,
            upsert: false,
          },
        );

      if (uploadError) {
        logDiagnostic(request, "storage", uploadError);

        return sendServerError(
          reply,
          "Photo could not be uploaded",
        );
      }

      const evidenceRecord:
        ServiceEvidenceRecord = {
        bucket:
          "service-evidence",
        path: storagePath,
        category: stage,
        content_type:
          file.mimetype,
        uploaded_at:
          new Date().toISOString(),
        assignment_id:
          assignment.id,
      };

      const args = { p_order_id: order.id, p_assignment_id: assignment.id,
        p_actor_id: providerUserId, p_record: evidenceRecord };
      // Freeze identity across retries: a network failure may follow a committed append.
      const attachment = await appendEvidenceSafely(args);
      if (attachment.error || !attachment.data) {
        logDiagnostic(request, "database_or_rpc", attachment.error);
        if (attachment.definiteAbort) {
          const cleanup = await supabase.storage.from("service-evidence").remove([storagePath]);
          if (cleanup.error) logDiagnostic(request, "storage", cleanup.error);
        }
        return sendConflict(reply, attachment.definiteAbort
          ? "Service order changed before the photo could be attached"
          : "Photo attachment could not be confirmed; retry/reconciliation is required");
      }
      const updatedOrder = attachment.data;

      return reply.code(201).send({
        message:
          stage === "before"
            ? "BEFORE photo uploaded successfully"
            : "AFTER photo uploaded successfully",
        evidence:
          evidenceRecord,
        order: updatedOrder,
      });
    },
  );

/*
 * ==========================================================
 * PATCH /service-order-assignments/:assignmentId/start
 * Provider qəbul etdiyi sifarişə başlayır.
 * Order və assignment birlikdə in_progress olur.
 * ==========================================================
 */

app.patch(
  "/service-order-assignments/:assignmentId/start",
  {
    preValidation: validateServiceOrderRequest,
      preHandler: requireAuth,
  },
  async (request, reply) => {
    const providerUserId =
      getAuthenticatedUserId(
        request,
      );

    const params =
      request.params as {
        assignmentId?: string;
      };

    if (
      !isNonEmptyString(
        params.assignmentId,
      )
    ) {
      return sendBadRequest(
        reply,
        "assignmentId is required",
      );
    }

    const {
      data: assignment,
      error: assignmentError,
    } = await supabase
      .from(
        "service_order_assignments",
      )
      .select("*")
      .eq(
        "id",
        params.assignmentId,
      )
      .single();

    if (
      assignmentError ||
      !assignment
    ) {
      return sendNotFound(
        reply,
        "Service order assignment not found",
      );
    }

    if (
      assignment.provider_id !==
      providerUserId
    ) {
      return sendForbidden(
        reply,
        "You are not allowed to start this assignment",
      );
    }

    const eligibleRole = await requireProviderEligibility(request, reply, providerUserId);
    if (!eligibleRole) return;

      if (!admitResource(app, request, reply, "lifecycle", assignment.id)) return;

    if (
      assignment.status !==
      "accepted"
    ) {
      return sendConflict(
        reply,
        "Only accepted assignments can be started",
      );
    }

    const {
      data: order,
      error: orderError,
    } = await supabase
      .from("service_orders")
      .select("*")
      .eq(
        "id",
        assignment.order_id,
      )
      .single();

    if (
      orderError ||
      !order
    ) {
      return sendNotFound(
        reply,
        "Service order not found",
      );
    }

    if (
      order.status !==
      "accepted"
    ) {
      return sendConflict(
        reply,
        "Only accepted service orders can be started",
      );
    }

      /*
     * ==========================================================
     * PRICE APPROVAL CHECK
     * ==========================================================
     *
     * Provider işi yalnız müştəri qiyməti
     * təsdiqlədikdən sonra başlada bilər.
     *
     * Qiymət axını:
     *
     * estimated
     *    ↓
     * offered
     *    ↓
     * confirmed
     *    ↓
     * START
     *
     * rejected / offered / estimated / unknown
     * vəziyyətlərində START bloklanır.
     * ==========================================================
     */

    if (
      order.price_status !==
      "confirmed"
    ) {
      return sendConflict(
        reply,
        "Customer must approve the provider price before the service can start",
      );
    }

    if (
      order.final_price ===
        null ||
      order.final_price ===
        undefined
    ) {
      return sendConflict(
        reply,
        "Approved final price is required before starting the service",
      );
    }

    if (
      !hasAssignmentEvidence(
        order.evidence_files,
        "before",
        assignment.id,
      )
    ) {
      return sendConflict(
        reply,
        "BEFORE photo is required before starting the service",
      );
    }

    const transition = await supabase.rpc("austa_p2c_order_transition", {
      p_order_id: order.id, p_assignment_id: assignment.id, p_actor_id: providerUserId,
      p_action: "start", p_final_price: null, p_price_status: null,
    });
    if (transition.error || !transition.data?.order || !transition.data?.assignment)
      return rpcFailure(reply, transition.error, "Service order could not be started");
    const { order: startedOrder, assignment: startedAssignment } = transition.data;

    return reply.send({
      message:
        "Service order started successfully",
      order:
        startedOrder,
      assignment:
        startedAssignment,
    });
  },
);
  /*
   * ==========================================================
   * PATCH /service-order-assignments/:assignmentId/work-report
   * Provider's persistent, participant-visible repair report.
   * ==========================================================
   */
  app.patch(
    "/service-order-assignments/:assignmentId/work-report",
    {
      preValidation: validateServiceOrderRequest,
      preHandler: requireAuth,
    },
    async (request, reply) => {
      const providerUserId = getAuthenticatedUserId(request);
      const params = request.params as { assignmentId?: string };
      if (!isNonEmptyString(params.assignmentId)) return sendBadRequest(reply, "assignmentId is required");
      const report = validateServiceWorkReport((request.body ?? {}) as ServiceWorkReportBody);
      if (!report) return sendBadRequest(reply, "parts_replaced must contain up to 50 names and work_performed must contain 3–4000 characters");

      const { data: assignment, error: assignmentError } = await supabase
        .from("service_order_assignments").select("*").eq("id", params.assignmentId).single();
      if (assignmentError || !assignment) return sendNotFound(reply, "Service order assignment not found");
      if (assignment.provider_id !== providerUserId) return sendForbidden(reply, "You are not allowed to update this work report");
      const eligibleRole = await requireProviderEligibility(request, reply, providerUserId);
      if (!eligibleRole) return;
      if (assignment.status !== "in_progress") return sendConflict(reply, "Work report can only be saved while the service is in progress");
      if (!admitResource(app, request, reply, "lifecycle", assignment.id)) return;

      const { data: order, error: orderError } = await supabase
        .from("service_orders").select("*").eq("id", assignment.order_id).single();
      if (orderError || !order) return sendNotFound(reply, "Service order not found");
      if (order.status !== "in_progress" || order.service_category !== "mechanic_service")
        return sendConflict(reply, "Repair report requires an in-progress mechanic service order");

      const workReport = { ...report, updated_at: new Date().toISOString(), assignment_id: assignment.id };
      const { data: updatedOrder, error: updateError } = await supabase
        .from("service_orders").update({ work_report: workReport }).eq("id", order.id)
        .eq("status", "in_progress").select("*").single();
      if (updateError || !updatedOrder) {
        logDiagnostic(request, "database_or_rpc", updateError);
        return sendServerError(reply, "Repair report could not be saved");
      }
      return reply.send({ message: "Repair report saved", order: updatedOrder, work_report: workReport });
    },
  );

  /*
   * ==========================================================
   * PATCH /service-order-assignments/:assignmentId/complete
   * Provider işi tamamlayır.
   * ==========================================================
   */

  app.patch(
    "/service-order-assignments/:assignmentId/complete",
    {
      preValidation: validateServiceOrderRequest,
      preHandler: requireAuth,
    },
    async (request, reply) => {
      const providerUserId =
        getAuthenticatedUserId(
          request,
        );

      const params =
        request.params as {
          assignmentId?: string;
        };

      const body =
        (request.body ?? {}) as CompleteAssignmentBody;

      if (
        !isNonEmptyString(
          params.assignmentId,
        )
      ) {
        return sendBadRequest(
          reply,
          "assignmentId is required",
        );
      }

      const {
        data: assignment,
        error: assignmentError,
      } = await supabase
        .from(
          "service_order_assignments",
        )
        .select("*")
        .eq(
          "id",
          params.assignmentId,
        )
        .single();

      if (
        assignmentError ||
        !assignment
      ) {
        return sendNotFound(
          reply,
          "Service order assignment not found",
        );
      }

      if (
        assignment.provider_id !==
        providerUserId
      ) {
        return sendForbidden(
          reply,
          "You are not allowed to complete this assignment",
        );
      }

      const eligibleRole = await requireProviderEligibility(request, reply, providerUserId);
      if (!eligibleRole) return;

      if (!admitResource(app, request, reply, "lifecycle", assignment.id)) return;

     if (
  assignment.status !==
  "in_progress"
) {
  return sendConflict(
    reply,
    "Only in-progress assignments can be completed",
  );
}

      const {
        data: order,
        error: orderError,
      } = await supabase
        .from("service_orders")
        .select("*")
        .eq(
          "id",
          assignment.order_id,
        )
        .single();

      if (
        orderError ||
        !order
      ) {
        return sendNotFound(
          reply,
          "Service order not found",
        );
      }

      if (
        order.status !==
        "in_progress"
      ) {
        return sendConflict(
          reply,
          "Only in-progress service orders can be completed",
        );
      }

      if (order.service_category === "mechanic_service" &&
        (!order.work_report || order.work_report.assignment_id !== assignment.id ||
          !Array.isArray(order.work_report.parts_replaced) ||
          typeof order.work_report.work_performed !== "string" ||
          order.work_report.work_performed.trim().length < 3)) {
        return sendConflict(reply, "Save the replaced parts and completed work report before completing this mechanic service");
      }

      if (
        !hasAssignmentEvidence(
          order.evidence_files,
          "after",
          assignment.id,
        )
      ) {
        return sendConflict(
          reply,
          "AFTER photo is required before completing the service",
        );
      }

      let finalPrice:
        | number
        | null = null;

      if (
        body.final_price !==
          undefined &&
        body.final_price !==
          null &&
        body.final_price !== ""
      ) {
        finalPrice =
          optionalNumber(
            body.final_price,
          );

        if (
          finalPrice === null ||
          finalPrice < 0
        ) {
          return sendBadRequest(
            reply,
            "final_price must be a valid non-negative number",
          );
        }
      }

      if (order.price_status === "confirmed" && finalPrice !== null &&
        finalPrice !== Number(order.final_price)) {
        return sendConflict(reply, "The confirmed price cannot change at completion without a new customer-approved offer");
      }

     const priceStatus: PriceStatus =
  order.price_status ===
    "confirmed"
    ? "final"
    : body.price_status ===
        undefined ||
      body.price_status === null ||
      body.price_status === ""
      ? finalPrice !== null
        ? "final"
        : ((order.price_status ??
            "unknown") as PriceStatus)
      : (body.price_status as PriceStatus);

      if (
        !isAllowed(
          priceStatus,
          allowedPriceStatuses,
        )
      ) {
        return sendBadRequest(
          reply,
          "Invalid price_status",
        );
      }

      if (
        (priceStatus ===
          "confirmed" ||
          priceStatus === "final") &&
        finalPrice === null &&
        order.final_price === null
      ) {
        return sendBadRequest(
          reply,
          "final_price is required when price_status is confirmed or final",
        );
      }

      const transition = await supabase.rpc("austa_p2c_order_transition", {
        p_order_id: order.id, p_assignment_id: assignment.id, p_actor_id: providerUserId,
        p_action: "complete", p_final_price: finalPrice, p_price_status: priceStatus,
      });
      if (transition.error?.code === "23514" && transition.error.message === "Enter the actual vehicle odometer reading before completing service")
        return sendConflict(reply, "Servisi tamamlamazdan əvvəl müştəri avtomobilin real cari yürüşünü (km) daxil etməlidir.");
      if (transition.error || !transition.data?.order || !transition.data?.assignment)
        return rpcFailure(reply, transition.error, "Service order could not be completed");
      const { order: completedOrder, assignment: completedAssignment } = transition.data;

      return reply.send({
        message:
          "Service order completed successfully",
        order: completedOrder,
        assignment:
          completedAssignment,
      });
    },
  );

  /*
   * ==========================================================
   * PATCH /service-orders/:orderId/cancel
   * Customer sifarişi ləğv edir.
   * ==========================================================
   */

  app.patch(
    "/service-orders/:orderId/cancel",
    {
      preValidation: validateServiceOrderRequest,
      preHandler: requireAuth,
    },
    async (request, reply) => {
      const customerId =
        getAuthenticatedUserId(
          request,
        );

      const params =
        request.params as {
          orderId?: string;
        };

      if (
        !isNonEmptyString(
          params.orderId,
        )
      ) {
        return sendBadRequest(
          reply,
          "orderId is required",
        );
      }

      const {
        data: order,
        error: orderError,
      } = await supabase
        .from("service_orders")
        .select("*")
        .eq(
          "id",
          params.orderId,
        )
        .single();

      if (
        orderError ||
        !order
      ) {
        return sendNotFound(
          reply,
          "Service order not found",
        );
      }

      if (
        order.customer_id !==
        customerId
      ) {
        return sendForbidden(
          reply,
          "You are not allowed to cancel this service order",
        );
      }

      if (!admitResource(app, request, reply, "lifecycle", order.id)) return;

      if (
        order.status ===
        "completed"
      ) {
        return sendConflict(
          reply,
          "Completed service orders cannot be cancelled",
        );
      }

      if (
        order.status ===
        "cancelled"
      ) {
        return sendConflict(
          reply,
          "Service order is already cancelled",
        );
      }

      const transition = await supabase.rpc("austa_p2c_order_transition", {
        p_order_id: order.id, p_assignment_id: null, p_actor_id: customerId,
        p_action: "cancel", p_final_price: null, p_price_status: null,
      });
      if (transition.error || !transition.data?.order)
        return rpcFailure(reply, transition.error, "Service order could not be cancelled");
      const cancelledOrder = transition.data.order;

      return reply.send({
        message:
          "Service order cancelled successfully",
        order: cancelledOrder,
      });
    },
  );

  /*
 * ==========================================================
 * PATCH /service-orders/:orderId/price/approve
 * Customer provider tərəfindən təklif edilən qiyməti
 * təsdiqləyir.
 *
 * proposed_price → final_price
 * price_status   → confirmed
 * ==========================================================
 */

app.patch(
  "/service-orders/:orderId/price/approve",
  {
    preValidation: validateServiceOrderRequest,
      preHandler: requireAuth,
  },
  async (request, reply) => {
    const customerId =
      getAuthenticatedUserId(
        request,
      );

    const params =
      request.params as {
        orderId?: string;
      };

    if (
      !isNonEmptyString(
        params.orderId,
      )
    ) {
      return sendBadRequest(
        reply,
        "orderId is required",
      );
    }

    const {
      data: order,
      error: orderError,
    } = await supabase
      .from("service_orders")
      .select("*")
      .eq(
        "id",
        params.orderId,
      )
      .single();

    if (
      orderError ||
      !order
    ) {
      return sendNotFound(
        reply,
        "Service order not found",
      );
    }

    if (
      order.customer_id !==
      customerId
    ) {
      return sendForbidden(
        reply,
        "You are not allowed to approve the price for this service order",
      );
    }

      if (!admitResource(app, request, reply, "pricing", order.id)) return;

    if (
      order.status !==
      "accepted"
    ) {
      return sendConflict(
        reply,
        "Price can only be approved for an accepted service order",
      );
    }

    if (
      order.price_status !==
      "offered"
    ) {
      return sendConflict(
        reply,
        "There is no pending provider price offer to approve",
      );
    }

    if (
      order.proposed_price ===
        null ||
      order.proposed_price ===
        undefined
    ) {
      return sendConflict(
        reply,
        "Provider price offer is missing",
      );
    }

    const { data: updatedOrder, error: updateError } = await supabase.rpc(
      "austa_p2c_price_transition", {
        p_order_id: order.id, p_assignment_id: null, p_actor_id: customerId,
        p_action: "approve", p_price: null, p_expected: priceSnapshot(order),
      });

    if (
      updateError ||
      !updatedOrder
    ) {
      logDiagnostic(request, "database_or_rpc", updateError);

      return rpcFailure(reply, updateError, "Price offer could not be approved");
    }

    return reply.send({
      message:
        "Price offer approved successfully",

      price: {
        estimated_price_min:
          updatedOrder.estimated_price_min,

        estimated_price_max:
          updatedOrder.estimated_price_max,

        proposed_price:
          updatedOrder.proposed_price,

        final_price:
          updatedOrder.final_price,

        price_status:
          updatedOrder.price_status,

        price_responded_at:
          updatedOrder.price_responded_at,
      },

      order:
        updatedOrder,
    });
  },
);


/*
 * ==========================================================
 * PATCH /service-orders/:orderId/price/reject
 * Customer provider tərəfindən təklif edilən qiyməti
 * rədd edir.
 *
 * Provider bundan sonra yeni qiymət təklif edə bilər.
 * ==========================================================
 */

app.patch(
  "/service-orders/:orderId/price/reject",
  {
    preValidation: validateServiceOrderRequest,
      preHandler: requireAuth,
  },
  async (request, reply) => {
    const customerId =
      getAuthenticatedUserId(
        request,
      );

    const params =
      request.params as {
        orderId?: string;
      };

    if (
      !isNonEmptyString(
        params.orderId,
      )
    ) {
      return sendBadRequest(
        reply,
        "orderId is required",
      );
    }

    const {
      data: order,
      error: orderError,
    } = await supabase
      .from("service_orders")
      .select("*")
      .eq(
        "id",
        params.orderId,
      )
      .single();

    if (
      orderError ||
      !order
    ) {
      return sendNotFound(
        reply,
        "Service order not found",
      );
    }

    if (
      order.customer_id !==
      customerId
    ) {
      return sendForbidden(
        reply,
        "You are not allowed to reject the price for this service order",
      );
    }

      if (!admitResource(app, request, reply, "pricing", order.id)) return;

    if (
      order.status !==
      "accepted"
    ) {
      return sendConflict(
        reply,
        "Price can only be rejected for an accepted service order",
      );
    }

    if (
      order.price_status !==
      "offered"
    ) {
      return sendConflict(
        reply,
        "There is no pending provider price offer to reject",
      );
    }

    const { data: updatedOrder, error: updateError } = await supabase.rpc(
      "austa_p2c_price_transition", {
        p_order_id: order.id, p_assignment_id: null, p_actor_id: customerId,
        p_action: "reject", p_price: null, p_expected: priceSnapshot(order),
      });

    if (
      updateError ||
      !updatedOrder
    ) {
      logDiagnostic(request, "database_or_rpc", updateError);

      return rpcFailure(reply, updateError, "Price offer could not be rejected");
    }

    return reply.send({
      message:
        "Price offer rejected successfully",

      price: {
        estimated_price_min:
          updatedOrder.estimated_price_min,

        estimated_price_max:
          updatedOrder.estimated_price_max,

        proposed_price:
          updatedOrder.proposed_price,

        final_price:
          updatedOrder.final_price,

        price_status:
          updatedOrder.price_status,

        price_responded_at:
          updatedOrder.price_responded_at,
      },

      order:
        updatedOrder,
    });
  },
 );
}
