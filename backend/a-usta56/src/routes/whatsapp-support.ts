import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { supabase as defaultSupabase } from "../config/supabase.js";
import { requireAuth, type AuthenticatedRequest } from "../middleware/auth.js";

type SupportOptions = { supabase?: any; fetchImpl?: typeof fetch; env?: NodeJS.ProcessEnv };
type RouteRequest = FastifyRequest & Partial<AuthenticatedRequest>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MEDIA = new Map([
  ["image/jpeg", { type: "image", extension: "jpg" }], ["image/png", { type: "image", extension: "png" }], ["image/webp", { type: "image", extension: "webp" }],
  ["video/mp4", { type: "video", extension: "mp4" }], ["video/quicktime", { type: "video", extension: "mov" }],
  ["application/pdf", { type: "document", extension: "pdf" }], ["text/plain", { type: "document", extension: "txt" }],
  ["application/msword", { type: "document", extension: "doc" }], ["application/vnd.openxmlformats-officedocument.wordprocessingml.document", { type: "document", extension: "docx" }],
]);
const MAX_MEDIA_BYTES = 10 * 1024 * 1024;
const safeText = (value: unknown, max: number) => typeof value === "string" ? value.trim().slice(0, max) : "";
const bad = (reply: FastifyReply, message: string) => reply.code(400).header("cache-control", "no-store").send({ error: "Bad Request", message });
const fail = (reply: FastifyReply, status: number, message: string) => reply.code(status).header("cache-control", "no-store").send({ error: status === 403 ? "Forbidden" : "Service Unavailable", message });

async function isAdmin(db: any, userId: string) {
  const { data, error } = await db.from("profiles").select("id").eq("id", userId).eq("role", "admin").eq("is_active", true).maybeSingle();
  return !error && !!data;
}
function metaConfig(env: NodeJS.ProcessEnv) {
  const graphVersion = env.META_GRAPH_API_VERSION?.trim() || "";
  const phoneNumberId = env.META_WA_PHONE_NUMBER_ID?.trim() || "";
  const wabaId = env.META_WA_WABA_ID?.trim() || "";
  const businessNumber = env.META_WA_BUSINESS_NUMBER?.trim() || "";
  const token = env.META_WA_ACCESS_TOKEN?.trim() || "";
  return /^v\d+\.\d+$/.test(graphVersion) && /^\d{6,30}$/.test(phoneNumberId) && /^\d{6,30}$/.test(wabaId) && /^\+994\d{9}$/.test(businessNumber) && token.length >= 20 ? { graphVersion, phoneNumberId, wabaId, businessNumber, token } : null;
}
async function verifyBusinessAsset(fetchImpl: typeof fetch, config: NonNullable<ReturnType<typ