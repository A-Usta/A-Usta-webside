# WhatsApp OTP inteqrasiyası

Veb və mobil müştərilər Supabase Auth telefon OTP istifadə edir. OTP-ni Supabase yaradır, müddətini və təsdiqini idarə edir, sessiyanı yaradır. Send SMS Hook yalnız Meta Authentication template təsdiq ediləndən və provider tam hazır olandan sonra OTP-ni WhatsApp-a ötürür.

## TEST üçün lazım olanlar

- Mövcud Meta tətbiq A-USTA-nın (4652223431702180) düzgün A-Usta portfolio/WABA/telefonla əlaqəsini təsdiqləyin. Business Suite-də tətbiqin qoşulmuş aktivi görünmür; WhatsApp Accounts səhifəsində görünən nömrə Meta test nömrəsidir.
- Meta Business Verification və şirkətin telefon nömrəsinin Meta rəsmi axınında qeydiyyat/təsdiqini tamamlayın. Mövcud WhatsApp hesabını köçürmə və ya silmə əməliyyatını avtomatik etməyin.
- AUTHENTICATION kateqoriyasında Copy Code OTP düyməsi olan şablon yaradın və Meta təsdiqini gözləyin.
- Supabase Auth Hook secret və Meta Graph API token/phone-number ID/template parametrlərini yalnız TEST Edge Function secrets-də saxlayın. Mobil build və veb config-ə yazmayın.
- Supabase Auth > Hooks > Send SMS-ni deploy edilmiş funksiyaya bağlayın. SMS hook secret imzası yoxlanmalıdır.
- Müştərilər channel=sms göndərir, hook WhatsApp ilə çatdırır; təsdiq type=sms olur. Mövcud hesabı telefonla bağlamaq updateUser(phone) və phone_change yoxlamasından istifadə edir və eyni user ID-ni saxlayır.

## Server-only Edge Function dəyişənləri

SEND_SMS_HOOK_SECRET, WHATSAPP_OTP_ENABLED, WHATSAPP_OTP_TEMPLATE_STATUS, META_GRAPH_API_VERSION, META_WA_PHONE_NUMBER_ID, META_WA_WABA_ID, META_WA_ACCESS_TOKEN, META_WA_OTP_TEMPLATE_NAME, META_WA_OTP_TEMPLATE_LANGUAGE.

Veb və mobil tətbiqlər `GET /functions/v1/whatsapp-send-sms` readiness cavabını oxuyur. Yalnız `enabled: true` olanda WhatsApp OTP giriş UI-si görünür; status söndürülmüş və ya əldə olunmamış halda e-poçt/parol girişində dəyişiklik olmur. Buna görə təsdiqdən sonra activation server-side `WHATSAPP_OTP_ENABLED=true`, `WHATSAPP_OTP_TEMPLATE_STATUS=APPROVED`, Meta template/provider secrets və Supabase Phone Auth konfiqurasiyası ilə edilir; mobil APK yenidən build edilmir. Readiness endpoint açar/token dəyərlərini qaytarmır.

Meta real nömrə, təsdiqlənmiş şablon və server sirləri hazır olmadan canlı OTP göndərilməyəcək. Dəyişənlər çatışmazsa funksiyadan mesaj getməyəcək.

## V4.24.1 webhook və canlı nömrə blokları

`whatsapp-webhook` GET challenge sorğusunu serverdəki `META_WA_WEBHOOK_VERIFY_TOKEN` ilə yoxlayır, POST sorğusunda isə xam HTTP body üçün Meta `X-Hub-Signature-256` HMAC imzasını `META_WA_APP_SECRET` ilə təsdiqləyir. İmza təsdiqlənmədən payload emal edilmir. Funksiya yalnız WAMID, `sent/delivered/read/failed` statusu və timestamp saxlayır; telefon, mesaj mətni, OTP və xam payload saxlanmır. `austa_private.whatsapp_delivery_status_events` üçün browser rollarının girişi bağlıdır; yazı server-only RPC ilə edilir.

Webhook Edge Function-u deploy edilməyib və Meta Dashboard-da qeydiyyata alınmayıb. Lazım olan server secret-lər: `META_WA_WEBHOOK_VERIFY_TOKEN`, `META_WA_APP_SECRET`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`. Meta tərəfdə callback URL və `messages` field subscription-u rəsmi hesabın sahibi qoşmalıdır. Xəta zamanı status RPC yazısı 503 qaytarır ki, Meta retry edə bilsin.

Hazırkı webhook **inbound dəstək mesajlarının mətnini qəbul etmir və inbox-da göstərmir**; o, yalnız imzalanmış delivery/status bildirişlərini saxlayır. Sifariş, usta, evakuator, yükdaşıma və rezervasiya bildirişləri üçün outbound template/notification sender bu PR-də hazır deyil. Buna görə real WhatsApp Business mesajlaşması, inbound/outbound support və order notification-lar BLOCKED qalır.

Rəsmi nömrə Meta Business/WABA aktivinə əlavə edilməyib; əvvəl görünən nömrə Meta test nömrəsidir. Sahibi rəsmi nömrəni təqdim etməli, şirkət/Meta sahibliyini təsdiqləməli və varsa mövcud WhatsApp hesabı üçün Cloud API-yə keçid addımını özü təsdiqləməlidir. İndiyə qədər nömrə daşınmayıb və istifadəçiyə mesaj göndərilməyib. Production və TEST secrets ayrı saxlanılmalıdır; real nömrə təsdiqi və göndərmə yalnız sahibin Meta tərəfdəki təsdiqindən sonra mümkündür.
