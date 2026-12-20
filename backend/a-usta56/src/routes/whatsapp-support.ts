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
async function verifyBusinessAsset(fetchImpl: typeof fetch, config: NonNullable<ReturnType<typeof metaConfig>>) {
  const url = `https://graph.facebook.com/${config.graphVersion}/${config.wabaId}/phone_numbers?fields=id,display_phone_number&limit=100`;
  const response = await fetchImpl(url, { headers: { authorization: `Bearer ${config.token}` }, signal: AbortSignal.timeout(10_000) }).catch(() => null);
  const payload = await response?.json().catch(() => null) as { data?: Array<{ id?: string; display_phone_number?: string }> } | null;
  const expectedPhone = config.businessNumber.replace(/\D/g, "");
  return !!response?.ok && Array.isArray(payload?.data) && payload.data.some(item => item.id === config.phoneNumberId && (item.display_phone_number || "").replace(/\D/g, "") === expectedPhone);
}
function validBytes(mime: string, bytes: Buffer) {
  if (mime === "image/jpeg") return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (mime === "image/png") return bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  if (mime === "image/webp") return bytes.length >= 12 && bytes.subarray(0,4).toString("ascii") === "RIFF" && bytes.subarray(8,12).toString("ascii") === "WEBP";
  if (mime === "video/mp4" || mime === "video/quicktime") return bytes.length >= 12 && bytes.subarray(4,8).toString("ascii") === "ftyp";
  if (mime === "application/pdf") return bytes.subarray(0,5).toString("ascii") === "%PDF-";
  if (mime === "application/msword") return bytes.length >= 4 && bytes.subarray(0,4).equals(Buffer.from([0xd0,0xcf,0x11,0xe0]));
  if (mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") return bytes.length >= 4 && bytes.subarray(0,2).toString("ascii") === "PK";
  if (mime === "text/plain") return !bytes.subarray(0, Math.min(bytes.length, 4096)).includes(0);
  return false;
}

export async function whatsappSupportRoutes(app: FastifyInstance, options: SupportOptions = {}) {
  const db = options.supabase ?? defaultSupabase;
  const fetchImpl = options.fetchImpl ?? fetch;
  const env = options.env ?? process.env;
  const authorized = async (request: RouteRequest, reply: FastifyReply) => {
    const userId = request.user?.id;
    if (!userId) { await reply.code(401).header("cache-control", "no-store").send({ error: "Unauthorized" }); return null; }
    if (!(await isAdmin(db, userId))) { await fail(reply, 403, "Bu bölmə yalnız aktiv adminlər üçündür."); return null; }
    return userId;
  };

  app.get("/admin/whatsapp/config", { preHandler: requireAuth }, async (request: RouteRequest, reply) => {
    if (!(await authorized(request, reply))) return;
    const config = metaConfig(env);
    const wabaConfigured = /^\d{6,30}$/.test(env.META_WA_WABA_ID?.trim() || "");
    const businessAccountVerified = config ? await verifyBusinessAsset(fetchImpl, config) : false;
    const webhookConfigured = !!env.META_WA_WEBHOOK_VERIFY_TOKEN && !!env.META_WA_APP_SECRET;
    return reply.header("cache-control", "private, no-store").send({ configured: !!config && businessAccountVerified && webhookConfigured, wabaConfigured, businessAccountVerified, businessNumber: businessAccountVerified ? config?.businessNumber : null, webhookConfigured });
  });

  app.get("/admin/whatsapp/conversations", { preHandler: requireAuth }, async (request: RouteRequest, reply) => {
    const userId = await authorized(request, reply); if (!userId) return;
    const query = request.query as { q?: string; status?: string; category?: string; limit?: string };
    const q = safeText(query.q, 120), status = query.status || null, category = query.category || null;
    const limit = query.limit === undefined ? 50 : Number(query.limit);
    if (query.q !== undefined && (typeof query.q !== "string" || query.q.length > 120) || !Number.isInteger(limit) || limit < 1 || limit > 100) return bad(reply, "Axtarış və limit məlumatlarını yoxlayın.");
    if (status && !["open","in_progress","resolved"].includes(status)) return bad(reply, "Müraciət statusu düzgün deyil.");
    if (category && !["listing_help","technical_issue","suggestion","complaint","positive_feedback","negative_feedback","general"].includes(category)) return bad(reply, "Müraciət kateqoriyası düzgün deyil.");
    const { data, error } = await db.rpc("austa_admin_list_whatsapp_support_conversations", { p_query:q || null, p_status:status, p_category:category, p_limit:limit });
    if (error) return fail(reply, 503, "WhatsApp müraciətləri yüklənmədi.");
    return reply.header("cache-control", "private, no-store").send({ conversations:data ?? [] });
  });

  app.get("/admin/whatsapp/conversations/:conversationId/messages", { preHandler: requireAuth }, async (request: RouteRequest, reply) => {
    const userId = await authorized(request, reply); if (!userId) return;
    const { conversationId } = request.params as { conversationId:string };
    if (!UUID.test(conversationId)) return bad(reply, "Müraciət ID-si düzgün deyil.");
    const marked = await db.rpc("austa_admin_mark_whatsapp_support_read", { p_conversation_id:conversationId, p_admin_id:userId });
    if (marked.error || marked.data !== true) return fail(reply, marked.error ? 503 : 404, "Müraciət tapılmadı və ya oxunmuş statusu saxlanmadı.");
    const { data, error } = await db.rpc("austa_admin_list_whatsapp_support_messages", { p_conversation_id:conversationId, p_limit:200 });
    if (error) return fail(reply, 503, "Mesaj tarixçəsi yüklənmədi.");
    return reply.header("cache-control", "private, no-store").send({ messages:(data ?? []).reverse() });
  });

  app.patch("/admin/whatsapp/conversations/:conversationId", { preHandler: requireAuth }, async (request: RouteRequest, reply) => {
    const userId = await authorized(request, reply); if (!userId) return;
    const { conversationId } = request.params as { conversationId:string }, body = request.body as { status?:unknown; category?:unknown };
    if (!UUID.test(conversationId)) return bad(reply, "Müraciət ID-si düzgün deyil.");
    const status = body?.status === undefined ? null : body.status;
    const category = body?.category === undefined ? null : body.category;
    if (status === null && category === null) return bad(reply, "Status və ya kateqoriya dəyişdirilməlidir.");
    if (status !== null && (typeof status !== "string" || !["open","in_progress","resolved"].includes(status))) return bad(reply, "Müraciət statusu düzgün deyil.");
    if (category !== null && (typeof category !== "string" || !["listing_help","technical_issue","suggestion","complaint","positive_feedback","negative_feedback","general"].includes(category))) return bad(reply, "Müraciət kateqoriyası düzgün deyil.");
    const { data, error } = await db.rpc("austa_admin_update_whatsapp_support_conversation", { p_conversation_id:conversationId, p_admin_id:userId, p_status:status, p_category:category });
    if (error || data !== true) return fail(reply, error ? 503 : 404, "Müraciət yenilənmədi.");
    return reply.header("cache-control", "no-store").send({ updated:true });
  });

  app.post("/admin/whatsapp/conversations/:conversationId/reply", { preHandler: requireAuth }, async (request: RouteRequest, reply) => {
    const userId = await authorized(request, reply); if (!userId) return;
    const { conversationId } = request.params as { conversationId:string };
    if (!UUID.test(conversationId)) return bad(reply, "Müraciət ID-si düzgün deyil.");
    const config = metaConfig(env); if (!config) return fail(reply, 503, "Meta WhatsApp API konfiqurasiyası hazır deyil.");
    const conversationResult = await db.rpc("austa_admin_get_whatsapp_support_conversation", { p_conversation_id:conversationId });
    const conversation = Array.isArray(conversationResult.data) ? conversationResult.data[0] : conversationResult.data;
    if (conversationResult.error || !conversation?.id) return fail(reply, conversationResult.error ? 503 : 404, "Müraciət tapılmadı.");
    if (typeof conversation.customer_phone !== "string" || !/^\+?[1-9]\d{7,14}$/.test(conversation.customer_phone)) return fail(reply, 409, "Bu Coexistence müştərisinin telefon nömrəsi paylaşılmayıb; paneldən API cavabı göndərmək mümkün deyil.");
    const lastInbound = Date.parse(conversation.last_inbound_at || "");
    if (!Number.isFinite(lastInbound) || Date.now() - lastInbound > 24 * 60 * 60 * 1000 || lastInbound > Date.now() + 5 * 60 * 1000) return fail(reply, 409, "WhatsApp sərbəst cavab pəncərəsi bitib. Bu paneldə yalnız müştərinin son mesajından 24 saat ərzində cavab göndərilə bilər.");
    if (!(await verifyBusinessAsset(fetchImpl, config))) return fail(reply, 503, "Rəsmi WhatsApp Business nömrəsi və Meta hesabı serverdə təsdiqlənməyib.");

    let type = "text", body = "", mediaId:string|null = null, mimeType:string|null = null, filename:string|null = null;
    let attachment: { bytes:Buffer; mime:string; filename:string } | null = null;
    if (request.isMultipart()) {
      const file = await request.file({ limits:{ files:1, fields:1, parts:2, fileSize:MAX_MEDIA_BYTES } });
      if (!file) return bad(reply, "Şəkil, video və ya sənəd seçin.");
      const meta = MEDIA.get(file.mimetype.toLowerCase());
      if (!meta) return bad(reply, "Yalnız JPG, PNG, WEBP, MP4, MOV, PDF, TXT, DOC və DOCX faylları qəbul edilir.");
      const bytes = await file.toBuffer().catch(()=>null);
      if (!bytes || !bytes.length || bytes.length > MAX_MEDIA_BYTES || !validBytes(file.mimetype.toLowerCase(), bytes)) return bad(reply, "Faylın məzmunu və formatı uyğun deyil və ya 10 MiB həddini keçir.");
      const caption = safeText((file.fields?.caption as { value?:unknown } | undefined)?.value, 1024);
      type=meta.type;body=caption;mimeType=file.mimetype.toLowerCase();filename=file.filename.replace(/[^A-Za-z0-9._-]/g,"_").slice(0,160)||`attachment.${meta.extension}`;attachment={bytes,mime:mimeType,filename};
    } else {
      const input = request.body as { text?:unknown };
      body = safeText(input?.text, 4096);
      if (!body) return bad(reply, "Cavab mətni boş ola bilməz.");
    }

    const api = `https://graph.facebook.com/${config.graphVersion}`;
    if (attachment) {
      const form = new FormData();
      form.set("messaging_product","whatsapp");
      form.set("type",attachment.mime);
      form.set("file",new Blob([Uint8Array.from(attachment.bytes).buffer],{type:attachment.mime}),attachment.filename);
      const uploaded = await fetchImpl(`${api}/${config.phoneNumberId}/media`,{method:"POST",headers:{authorization:`Bearer ${config.token}`},body:form,signal:AbortSignal.timeout(20_000)}).catch(()=>null);
      const mediaPayload = await uploaded?.json().catch(()=>null) as {id?:string}|null;
      if (!uploaded?.ok || !mediaPayload?.id || !/^\d{6,30}$/.test(mediaPayload.id)) return fail(reply, 502, "WhatsApp media faylı yüklənmədi.");
      mediaId=mediaPayload.id;
    }
    const message:Record<string,unknown> = { messaging_product:"whatsapp",recipient_type:"individual",to:conversation.customer_phone,type };
    if (type === "text") message.text={preview_url:false,body};
    else message[type]={id:mediaId,...(body?{caption:body}:{}),...(type==="document"&&filename?{filename}:{})};
    const sent = await fetchImpl(`${api}/${config.phoneNumberId}/messages`,{method:"POST",headers:{authorization:`Bearer ${config.token}`,"content-type":"application/json"},body:JSON.stringify(message),signal:AbortSignal.timeout(15_000)}).catch(()=>null);
    const sentPayload = await sent?.json().catch(()=>null) as {messages?:Array<{id?:string}>}|null;
    const providerId=sentPayload?.messages?.[0]?.id;
    if (!sent?.ok || !providerId || !/^wamid\.[A-Za-z0-9._:-]{8,250}$/.test(providerId)) return fail(reply,502,"WhatsApp mesajı göndərilmədi.");
    const saved = await db.rpc("austa_admin_record_whatsapp_support_outbound",{p_conversation_id:conversationId,p_provider_message_id:providerId,p_admin_id:userId,p_message_type:type,p_body:body,p_media_id:mediaId,p_media_mime_type:mimeType,p_media_filename:filename,p_message_at:new Date().toISOString()});
    if (saved.error || saved.data !== true) return fail(reply,503,"WhatsApp cavabı göndərildi, lakin daxili tarixçədə qeyd oluna bilmədi. Meta çatdırılma statusu ilə yoxlayın; eyni mesajı təkrar göndərməyin.");
    return reply.code(201).header("cache-control","no-store").send({sent:true,messageId:providerId,type});
  });

  app.get("/admin/whatsapp/media/:mediaId", { preHandler: requireAuth }, async (request: RouteRequest, reply) => {
    if (!(await authorized(request, reply))) return;
    const { mediaId } = request.params as { mediaId:string };
    if (!/^\d{6,30}$/.test(mediaId)) return bad(reply,"Media ID-si düzgün deyil.");
    const allowed=await db.rpc("austa_admin_whatsapp_media_allowed",{p_media_id:mediaId});if(allowed.error||allowed.data!==true)return fail(reply,allowed.error?503:404,"Media bu dəstək tarixçəsinə aid deyil.");
    const config=metaConfig(env);if(!config||!(await verifyBusinessAsset(fetchImpl,config)))return fail(reply,503,"Rəsmi WhatsApp Business nömrəsi və Meta hesabı serverdə təsdiqlənməyib.");
    const metadata=await fetchImpl(`https://graph.facebook.com/${config.graphVersion}/${mediaId}`,{headers:{authorization:`Bearer ${config.token}`},signal:AbortSignal.timeout(10_000)}).catch(()=>null);
    const info=await metadata?.json().catch(()=>null) as {url?:string;mime_type?:string;file_size?:number}|null;
    let mediaUrl:URL;try{mediaUrl=new URL(info?.url||"");}catch{return fail(reply,503,"Media keçidi alınmadı.");}
    if(mediaUrl.protocol!=="https:"||!(mediaUrl.hostname==="lookaside.fbsbx.com"||mediaUrl.hostname.endsWith(".fbsbx.com")||mediaUrl.hostname.endsWith(".fbcdn.net")))return fail(reply,502,"Meta media host-u təsdiqlənmədi.");
    const mime=(info?.mime_type||"").toLowerCase();if(!MEDIA.has(mime))return fail(reply,415,"Media formatı dəstəklənmir.");
    if(Number.isFinite(info?.file_size)&&Number(info?.file_size)>MAX_MEDIA_BYTES)return fail(reply,413,"Media faylı 10 MiB həddini keçir.");
    const downloaded=await fetchImpl(mediaUrl,{headers:{authorization:`Bearer ${config.token}`},signal:AbortSignal.timeout(20_000)}).catch(()=>null);
    if(!downloaded?.ok)return fail(reply,502,"WhatsApp media endirilmədi.");
    const bytes=Buffer.from(await downloaded.arrayBuffer());if(!bytes.length||bytes.length>MAX_MEDIA_BYTES||!validBytes(mime,bytes))return fail(reply,502,"WhatsApp media məzmunu yoxlamadan keçmədi.");
    return reply.header("cache-control","private, no-store").header("x-content-type-options","nosniff").type(mime).send(bytes);
  });
}
