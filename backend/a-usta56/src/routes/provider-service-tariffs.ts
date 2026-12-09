import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { supabase } from "../config/supabase.js";
import { requireAuth, type AuthenticatedRequest } from "../middleware/auth.js";
import { calculateTariffEstimate, type ProviderPricingModel, type ProviderTariff } from "../services/provider-service-pricing.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CODE = /^[a-z][a-z0-9_]{1,63}$/;
const MODELS = new Set(["fixed", "range", "per_unit", "hourly", "per_km", "daily", "quote"]);

type RateInput = { provider_listing_id?: unknown; service_code?: unknown; pricing_model?: unknown; minimum_minor?: unknown; maximum_minor?: unknown; unit_code?: unknown; quantity?: unknown };
type RouteRequest = FastifyRequest & Partial<AuthenticatedRequest>;

function bad(reply: FastifyReply, message: string) { return reply.code(400).send({ error: "Bad Request", message }); }
function forbidden(reply: FastifyReply, message = "Bu əməliyyat üçün səlahiyyət yoxdur.") { return reply.code(403).send({ error: "Forbidden", message }); }
function amount(value: unknown): number | null | undefined {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) return undefined;
  return value;
}
function objectBody(value: unknown): RateInput {
  return value && typeof value === "object" && !Array.isArray(value) ? value as RateInput : {};
}

async function isAdmin(userId: string) {
  const { data, error } = await supabase.from("profiles").select("id").eq("id", userId).eq("role", "admin").eq("is_active", true).maybeSingle();
  return !error && !!data;
}

export async function verifiedProviderListing(listingId: string, ownerId?: string) {
  const query = supabase.from("service_provider_listings").select("id,owner_id,seller_profile_id,provider_type,status,title,name").eq("id", listingId).eq("status", "active");
  if (ownerId) query.eq("owner_id", ownerId);
  const { data: listing, error } = await query.maybeSingle();
  if (error || !listing?.owner_id || !listing.seller_profile_id) return null;
  const [{ data: seller, error: sellerError }, { data: profile, error: profileError }] = await Promise.all([
    supabase.from("seller_profiles").select("id,owner_id,business_type,status,verification_status").eq("id", listing.seller_profile_id).maybeSingle(),
    supabase.from("profiles").select("id,is_active,role").eq("id", listing.owner_id).maybeSingle(),
  ]);
  if (sellerError || profileError || !seller || !profile || seller.owner_id !== listing.owner_id || seller.business_type !== listing.provider_type || seller.status !== "active" || seller.verification_status !== "verified" || profile.is_active !== true) return null;
  const expectedRole = listing.provider_type === "usta" ? "mechanic" : listing.provider_type === "service" ? "shop" : listing.provider_type === "tow" ? "tow" : listing.provider_type === "cargo" ? "cargo" : null;
  if (!expectedRole || profile.role !== expectedRole) return null;
  return listing;
}

function parseRate(body: RateInput) {
  if (typeof body.provider_listing_id !== "string" || !UUID.test(body.provider_listing_id)) return { error: "Təminatçı elanının ID-si düzgün deyil." } as const;
  if (typeof body.service_code !== "string" || !CODE.test(body.service_code)) return { error: "Xidmət kodu düzgün deyil." } as const;
  if (typeof body.pricing_model !== "string" || !MODELS.has(body.pricing_model)) return { error: "Qiymət modeli düzgün deyil." } as const;
  const minimum = amount(body.minimum_minor), maximum = amount(body.maximum_minor);
  if (minimum === undefined || maximum === undefined) return { error: "Məbləğ tam və təhlükəsiz AZN qəpik dəyəri olmalıdır." } as const;
  const model = body.pricing_model;
  const expectedUnit: Record<string, string> = { per_unit: "unit", hourly: "hour", per_km: "km", daily: "day" };
  if (model === "quote" && (minimum !== null && minimum !== undefined || maximum !== null && maximum !== undefined)) return { error: "Sorğu ilə qiymətləndirmədə əvvəlcədən məbləğ göstərilmir." } as const;
  if (model === "fixed" && (minimum === null || minimum === undefined || maximum !== minimum)) return { error: "Sabit tarif üçün minimum və maksimum eyni olmalıdır." } as const;
  if (model === "range" && (minimum === null || minimum === undefined || maximum === null || maximum === undefined || maximum < minimum)) return { error: "Qiymət aralığı düzgün deyil." } as const;
  const unit = body.unit_code;
  if (expectedUnit[model] && (minimum === null || minimum === undefined || (maximum !== null && maximum !== undefined && maximum < minimum) || unit !== expectedUnit[model])) return { error: `Bu model üçün tarif vahidi ${expectedUnit[model]} olmalıdır.` } as const;
  return { value: { provider_listing_id: body.provider_listing_id, service_code: body.service_code, pricing_model: model, minimum_minor: minimum ?? null, maximum_minor: maximum ?? null, unit_code: expectedUnit[model] ?? (model === "per_unit" ? unit : null), currency: "AZN" } } as const;
}

export async function readActiveApprovedTariff(listingId: string, serviceCode: string) {
  if (!UUID.test(listingId) || !CODE.test(serviceCode) || !(await verifiedProviderListing(listingId))) return { data: null, error: null };
  const now = new Date().toISOString();
  return await supabase.from("provider_service_tariffs").select("id,provider_listing_id,service_code,pricing_model,minimum_minor,maximum_minor,unit_code,currency,effective_from,effective_until").eq("provider_listing_id", listingId).eq("service_code", serviceCode).eq("status", "approved").lte("effective_from", now).or(`effective_until.is.null,effective_until.gt.${now}`).order("effective_from", { ascending: false }).order("id", { ascending: false }).limit(1).maybeSingle();
}

export async function providerServiceTariffRoutes(app: FastifyInstance) {
  app.get("/provider-service-tariffs", { preHandler: requireAuth }, async (request: RouteRequest, reply) => {
    const userId = request.user?.id;
    if (!userId) return reply.code(401).send({ error: "Unauthorized" });
    const { data, error } = await supabase.from("provider_service_tariffs").select("id,provider_listing_id,service_code,pricing_model,minimum_minor,maximum_minor,unit_code,currency,status,effective_from,effective_until,approved_at,rejection_reason,created_at,updated_at").eq("provider_owner_id", userId).order("updated_at", { ascending: false }).limit(100);
    if (error) return reply.code(503).send({ error: "Service Unavailable", message: "Təminatçı tarifləri yüklənmədi." });
    return reply.header("cache-control", "private, no-store").send({ tariffs: data ?? [] });
  });

  // Safe customer catalogue: only approved, currently effective tariffs on
  // active KYC-verified listings. No owner IDs, contacts, private location or
  // unapproved prices leave the API.
  app.get("/provider-service-tariffs/catalog", { preHandler: requireAuth }, async (request, reply) => {
    const { service_code: serviceCode, quantity: rawQuantity } = request.query as { service_code?: string; quantity?: string };
    if (!serviceCode || !CODE.test(serviceCode)) return bad(reply, "Xidmət kodu düzgün göstərilməlidir.");
    const quantity = rawQuantity === undefined ? undefined : Number(rawQuantity);
    if (rawQuantity !== undefined && (!Number.isFinite(quantity) || quantity! <= 0 || quantity! > 1_000_000)) return bad(reply, "Tarif miqdarı düzgün deyil.");
    const now = new Date().toISOString();
    const { data: rows, error } = await supabase.from("provider_service_tariffs")
      .select("id,provider_listing_id,service_code,pricing_model,minimum_minor,maximum_minor,unit_code,currency,effective_from,effective_until")
      .eq("service_code", serviceCode).eq("status", "approved").lte("effective_from", now)
      .or(`effective_until.is.null,effective_until.gt.${now}`).order("effective_from", { ascending: false }).order("id", { ascending: false }).limit(100);
    if (error) return reply.code(503).send({ error: "Service Unavailable", message: "Təsdiqlənmiş tarif siyahısı yüklənmədi." });
    const tariffs = [];
    for (const row of rows ?? []) {
      if (row.pricing_model === "quote") continue;
      const listing = await verifiedProviderListing(row.provider_listing_id);
      if (!listing) continue;
      const estimate = calculateTariffEstimate(row as ProviderTariff, quantity);
      tariffs.push({
        id: row.id, provider_listing_id: row.provider_listing_id, service_code: row.service_code,
        pricing_model: row.pricing_model, minimum_minor: row.minimum_minor, maximum_minor: row.maximum_minor,
        unit_code: row.unit_code, currency: row.currency, effective_from: row.effective_from, effective_until: row.effective_until,
        provider: { title: listing.title ?? listing.name ?? "Təsdiqlənmiş təminatçı", provider_type: listing.provider_type },
        estimate, estimate_available: !!estimate,
      });
    }
    return reply.header("cache-control", "private, no-store").send({ tariffs });
  });

  app.get("/provider-service-tariffs/:listingId", async (request, reply) => {
    const { listingId } = request.params as { listingId: string };
    const { service_code: serviceCode } = request.query as { service_code?: string };
    if (!UUID.test(listingId) || !serviceCode || !CODE.test(serviceCode)) return bad(reply, "Təminatçı və xidmət kodu düzgün göstərilməlidir.");
    if (!(await verifiedProviderListing(listingId))) return reply.code(404).send({ error: "Not Found", message: "Təsdiqlənmiş və aktiv təminatçı tapılmadı." });
    const { data, error } = await readActiveApprovedTariff(listingId, serviceCode);
    if (error) return reply.code(503).send({ error: "Service Unavailable", message: "Təsdiqlənmiş tarif hazırda oxuna bilmir." });
    const quantity = Number((request.query as { quantity?: string }).quantity);
    const estimate = data ? calculateTariffEstimate(data as ProviderTariff, Number.isFinite(quantity) && quantity > 0 ? quantity : undefined) : null;
    return reply.header("cache-control", "private, no-store").send({ tariff: data ?? null, estimate, estimate_available: !!estimate });
  });

  app.post("/provider-service-tariffs/:listingId/estimate", { preHandler: requireAuth }, async (request, reply) => {
    const { listingId } = request.params as { listingId: string };
    const body = objectBody(request.body);
    if (typeof body.service_code !== "string" || !CODE.test(body.service_code)) return bad(reply, "Xidmət kodu düzgün deyil.");
    const { data, error } = await readActiveApprovedTariff(listingId, body.service_code);
    if (error) return reply.code(503).send({ error: "Service Unavailable", message: "Təsdiqlənmiş tarif hazırda oxuna bilmir." });
    if (!data) return reply.code(404).header("cache-control", "private, no-store").send({ estimate: null, estimate_available: false });
    const estimate = calculateTariffEstimate(data as ProviderTariff, body.quantity);
    return reply.header("cache-control", "private, no-store").send({ tariff_id: data.id, estimate, estimate_available: !!estimate });
  });

  app.get("/admin/provider-service-tariffs", { preHandler: requireAuth }, async (request: RouteRequest, reply) => {
    const userId = request.user?.id;
    if (!userId || !(await isAdmin(userId))) return forbidden(reply);
    const status = (request.query as { status?: string }).status;
    if (status && !["draft", "pending", "approved", "rejected", "retired"].includes(status)) return bad(reply, "Tarif statusu düzgün deyil.");
    let query = supabase.from("provider_service_tariffs").select("*").order("updated_at", { ascending: false }).limit(200);
    if (status) query = query.eq("status", status);
    const { data, error } = await query;
    if (error) return reply.code(503).send({ error: "Service Unavailable", message: "Tarif siyahısı yüklənmədi." });
    return reply.header("cache-control", "private, no-store").send({ tariffs: data ?? [] });
  });

  app.get("/admin/provider-service-tariffs/:tariffId/history", { preHandler: requireAuth }, async (request: RouteRequest, reply) => {
    const userId = request.user?.id;
    if (!userId || !(await isAdmin(userId))) return forbidden(reply);
    const { tariffId } = request.params as { tariffId: string };
    if (!UUID.test(tariffId)) return bad(reply, "Tarif ID-si düzgün deyil.");
    const { data, error } = await supabase.from("provider_service_tariff_history").select("id,tariff_id,actor_id,action,before_data,after_data,created_at").eq("tariff_id", tariffId).order("created_at", { ascending: true }).order("id", { ascending: true }).limit(500);
    if (error) return reply.code(503).send({ error: "Service Unavailable", message: "Tarif tarixçəsi yüklənmədi." });
    return reply.header("cache-control", "private, no-store").send({ history: data ?? [] });
  });

  app.post("/provider-service-tariffs", { preHandler: requireAuth }, async (request: RouteRequest, reply) => {
    const userId = request.user?.id;
    if (!userId) return reply.code(401).send({ error: "Unauthorized" });
    const parsed = parseRate(objectBody(request.body));
    if ("error" in parsed) return bad(reply, parsed.error ?? "Tarif məlumatı düzgün deyil.");
    const admin = await isAdmin(userId);
    const listing = await verifiedProviderListing(parsed.value.provider_listing_id, admin ? undefined : userId);
    if (!listing) return forbidden(reply, "Tarif yalnız aktiv və təsdiqlənmiş təminatçı profili üçün göndərilə bilər.");
    const { data, error } = await supabase.from("provider_service_tariffs").insert({ ...parsed.value, provider_owner_id: listing.owner_id, status: "pending", created_by: userId, updated_by: userId }).select("id,provider_listing_id,service_code,pricing_model,minimum_minor,maximum_minor,unit_code,currency,status,created_at,updated_at").single();
    if (error?.code === "23505") return reply.code(409).send({ error: "Conflict", message: "Bu xidmət üçün artıq açıq tarif müraciəti var." });
    if (error) return reply.code(503).send({ error: "Service Unavailable", message: "Tarif müraciəti saxlanılmadı." });
    return reply.code(201).header("cache-control", "no-store").send({ tariff: data });
  });

  app.patch("/provider-service-tariffs/:tariffId", { preHandler: requireAuth }, async (request: RouteRequest, reply) => {
    const userId = request.user?.id;
    const { tariffId } = request.params as { tariffId: string };
    if (!userId) return reply.code(401).send({ error: "Unauthorized" });
    if (!UUID.test(tariffId)) return bad(reply, "Tarif ID-si düzgün deyil.");
    const parsed = parseRate(objectBody(request.body));
    if ("error" in parsed) return bad(reply, parsed.error ?? "Tarif məlumatı düzgün deyil.");
    const admin = await isAdmin(userId);
    const { data: existing, error: readError } = await supabase.from("provider_service_tariffs").select("id,status,provider_listing_id,provider_owner_id").eq("id", tariffId).maybeSingle();
    if (readError) return reply.code(503).send({ error: "Service Unavailable", message: "Tarif yoxlanıla bilmədi." });
    if (!existing) return reply.code(404).send({ error: "Not Found", message: "Tarif tapılmadı." });
    if ((!admin && existing.provider_owner_id !== userId) || !["pending", "rejected"].includes(existing.status)) return forbidden(reply, "Yalnız özünüzə aid gözləyən və ya rədd edilmiş tarif redaktə oluna bilər.");
    const listing = await verifiedProviderListing(parsed.value.provider_listing_id, admin ? existing.provider_owner_id : userId);
    if (!listing || listing.owner_id !== existing.provider_owner_id) return forbidden(reply, "Tarif yalnız həmin təsdiqlənmiş təminatçıya aid aktiv elan üçün redaktə oluna bilər.");
    const { data, error } = await supabase.from("provider_service_tariffs").update({ ...parsed.value, status: "pending", approved_by: null, approved_at: null, effective_from: null, effective_until: null, rejection_reason: null, updated_by: userId, updated_at: new Date().toISOString() }).eq("id", tariffId).eq("status", existing.status).select("id,provider_listing_id,service_code,pricing_model,minimum_minor,maximum_minor,unit_code,currency,status,updated_at").maybeSingle();
    if (error?.code === "23505") return reply.code(409).send({ error: "Conflict", message: "Bu xidmət üçün başqa açıq tarif müraciəti var." });
    if (error) return reply.code(503).send({ error: "Service Unavailable", message: "Tarif yenilənmədi." });
    if (!data) return reply.code(409).send({ error: "Conflict", message: "Tarif paralel dəyişib; yeniləyib təkrar yoxlayın." });
    return reply.header("cache-control", "no-store").send({ tariff: data });
  });

  app.post("/admin/provider-service-tariffs/:tariffId/decision", { preHandler: requireAuth }, async (request: RouteRequest, reply) => {
    const userId = request.user?.id;
    if (!userId || !(await isAdmin(userId))) return forbidden(reply);
    const { tariffId } = request.params as { tariffId: string };
    const body = request.body as { decision?: string; effective_from?: string; effective_until?: string | null; reason?: string };
    if (!UUID.test(tariffId) || !["approve", "reject", "retire"].includes(body?.decision ?? "")) return bad(reply, "Tarif və qərar düzgün göstərilməlidir.");
    const { data: existing, error: readError } = await supabase.from("provider_service_tariffs").select("id,status,provider_listing_id,provider_owner_id,service_code,pricing_model,minimum_minor,maximum_minor,unit_code,currency").eq("id", tariffId).maybeSingle();
    if (readError) return reply.code(503).send({ error: "Service Unavailable", message: "Tarif yoxlanıla bilmədi." });
    if (!existing) return reply.code(404).send({ error: "Not Found", message: "Tarif tapılmadı." });
    if (body.decision === "approve") {
      const starts = body.effective_from ? Date.parse(body.effective_from) : Number.NaN;
      const ends = body.effective_until ? Date.parse(body.effective_until) : null;
      if (!Number.isFinite(starts) || (ends !== null && (!Number.isFinite(ends) || ends <= starts))) return bad(reply, "Təsdiq üçün qüvvəyə minmə tarixləri düzgün göstərilməlidir.");
      const listing = await verifiedProviderListing(existing.provider_listing_id, existing.provider_owner_id);
      if (!listing || !["pending", "rejected"].includes(existing.status)) return forbidden(reply, "Yalnız uyğun təsdiqlənmiş təminatçı tarif müraciəti təsdiqlənə bilər.");
      const { data, error } = await supabase.from("provider_service_tariffs").update({ status: "approved", effective_from: new Date(starts).toISOString(), effective_until: ends === null ? null : new Date(ends).toISOString(), approved_by: userId, approved_at: new Date().toISOString(), rejection_reason: null, updated_by: userId, updated_at: new Date().toISOString() }).eq("id", tariffId).eq("status", existing.status).select("id,status,effective_from,effective_until,approved_at").maybeSingle();
      if (error) return reply.code(503).send({ error: "Service Unavailable", message: "Tarif təsdiqi saxlanılmadı." });
      if (!data) return reply.code(409).send({ error: "Conflict", message: "Tarif paralel dəyişib; siyahını yeniləyib təkrar yoxlayın." });
      return reply.header("cache-control", "no-store").send({ tariff: data });
    }
    const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 1000) : "";
    if (body.decision === "reject" && !reason) return bad(reply, "İmtina səbəbi tələb olunur.");
    if (existing.status !== "pending" && !(body.decision === "retire" && existing.status === "approved")) return reply.code(409).send({ error: "Conflict", message: "Tarifin cari statusu bu qərara uyğun deyil." });
    const { data, error } = await supabase.from("provider_service_tariffs").update({ status: body.decision === "reject" ? "rejected" : "retired", rejection_reason: body.decision === "reject" ? reason : null, updated_by: userId, updated_at: new Date().toISOString() }).eq("id", tariffId).eq("status", existing.status).select("id,status,rejection_reason,updated_at").maybeSingle();
    if (error) return reply.code(503).send({ error: "Service Unavailable", message: "Tarif qərarı saxlanılmadı." });
    if (!data) return reply.code(409).send({ error: "Conflict", message: "Tarif paralel dəyişib; siyahını yeniləyib təkrar yoxlayın." });
    return reply.header("cache-control", "no-store").send({ tariff: data });
  });
}
