# A-USTA V4.24 — Production və launch hazırlığı

**Status:** audit və hazırlıq qeydi. Hüquqi məsləhət, Production buraxılışı və ya üçüncü tərəf konfiqurasiyasının təsdiqi deyil.

## Read-only yoxlamanın əhatəsi

Audit 9 dekabr 2026 tarixində aparılıb. Production Supabase layihəsi (`yafpnqcoyvoclmxdlxxc`) aktiv/sağlamdır. TEST Supabase (`xnhxneziasqthkhhntkv`) ayrıca layihə kimi aktiv/sağlamdır. Render inventarında `A-Usta-webside` adlı `main`-ə qoşulu Production API namizədi və ayrıca TEST API xidməti görünür. Xidmətlərin adları və branch-ləri görünür; bu, bütün şəbəkə və məlumat ayrılığının sübutu deyil.

Supabase Production read-only cədvəl siyahısında görünən 25 cədvəlin hamısında RLS aktiv göstərilib. Cədvəl siyahısı tam schema/RPC/Storage auditini əvəz etmir. Hosted migration inventarı cəmi iki versiya qaytardı; repository-dəki migration-ların Production-a tətbiq edildiyini bu inventarla təsdiqləmək mümkün olmadı.

Supabase Production security yoxlamasında kritik problem qaytarılmadı, amma warning-lər mövcuddur: 10 public `SECURITY DEFINER` funksiya `anon` üçün icra oluna bilən kimi işarələnib, həmçinin leaked-password protection söndürülüb. Burada heç bir funksiya icazəsi və Auth parametri dəyişdirilməyib. Hər funksiyanın intended caller-i yoxlanmalı və `anon` icazələri yalnız dar, təsdiqlənmiş migration ilə düzəldilməlidir; qoruyucu trigger funksiyalarının RPC kimi ifşası aradan qaldırılarkən trigger icrası qorunmalıdır.

Production Render API xidmətinin env **adları** yoxlanıb; dəyərlər oxunmayıb. Supabase URL və service-role açarı Production xidmətdə, TEST xidmətdə isə ayrıca URL/service-role açarı görünür. Production service-in CORS, rate limit, deploy/rollback, backup və real API davranışı bu env-name yoxlamasından təsdiqlənmir.

Cloudflare hesab bağlantısı read-only yoxlama zamanı yenidən autentifikasiya tələb etdi. Buna görə zone/DNS, nameserver, SSL/TLS rejimi, WAF, bot qaydası və Turnstile statusu yoxlanmayıb. DNS-ə toxunulmayıb. Production Supabase dashboard-un URL parametrləri yüklənmədi; TEST Auth URL konfiqurasiyasında Site URL `http://localhost:3000/?austa_env=test`, allowlist-də isə `austa://auth/callback` və həmin localhost URL-i görünür. Production Google OAuth callback/redirect və provider aktivliyi təsdiqlənməyib.

## Yoxlanmış mənbə kodu və mövcud təminatlar

- WEB giriş pəncərəsi `assets/account/web-auth.js`-dədir; Google OAuth callback sessiyası Supabase SDK ilə yoxlanır, tokenləri əl ilə parse etmir. Mövcud Gmail qeydiyyat siyasəti saxlanılıb.
- MOBILE hesab girişi `mobile/src/components/AccountScreens.tsx`-dədir; sessiya Supabase Auth-dan, cihazda isə `expo-secure-store`-dan istifadə edir. Google OAuth redirect `austa://auth/callback`-dir. WhatsApp OTP yalnız server capability `enabled` qaytardıqda göstərilir.
- Hüquqi mətnlər `info/index.html`-də var və sahib/hüquqşünas təsdiqi gözlədiyini açıq bildirir. Bu dəyişiklik hüquqi qüvvəyə minmə tarixi və razılıq jurnalını yaratmır.
- Listing lifecycle migration-larında 30 günlük expiry və expiry indeksləri, feed cursor RPC-si və pagination mövcuddur. Bu, 100,000 sətirdə yük sınağı deyil.
- Əvvəlki V4.23 platforma axınları bu PR-də yenidən qurulmur.

## Nəticələr

| Sahə | Status | Dəlil / qalan addım |
|---|---|---|
| PR #342 və baza | PASS | PR #342 `main`-ə merge olunub; V4.24 branch-i `831ca69`-dan yaradılıb. |
| Google OAuth brendi / auth.a-usta.az | BLOCKED | TEST Site URL hələ localhost-dur; Production callback, Google consent screen, domen təsdiqi və Supabase custom domain yoxlanmayıb. Custom domain qiyməti yoxlanmayıb; pullu feature üzrə heç bir dəyişiklik edilməyib. |
| SMTP və e-poçt çatdırılması | BLOCKED | Production SMTP/template ayarları və Gmail çatdırılması yoxlanmayıb. Render-də SMTP açar adı yoxdur; bu, Supabase Auth SMTP konfiqurasiyası barədə nəticə vermir. SPF/DKIM/DMARC yoxlanmayıb. |
| Cloudflare DNS/SSL/WAF/Turnstile | BLOCKED | Cloudflare bağlantısı re-auth tələb etdi. DNS/SSL dəyişməyib. |
| Production Supabase/Render audit | BLOCKED | Read-only snapshot alınıb, amma migration drift, Storage policy, bütün RPC icazələri, backup/PITR, rollback, monitorinq və canlı API sınaqları tam deyil. Linter warning-ləri açıqdır. |
| WhatsApp Business | BLOCKED | Repository-də `whatsapp-send-sms` capability var; Meta Cloud API, rəsmi nömrə, webhook signature və real inbound/outbound mesajları təsdiqlənməyib. Nömrəyə toxunulmayıb. |
| Məxfilik siyasəti | BLOCKED | Mövcud mətn təsdiq gözləyir; hüquqşünas, retensiya müddətləri, məsul şəxs və faktiki subprocessor/ölkələr təsdiqlənməyib. |
| İstifadə şərtləri | BLOCKED | Vasitəçi rolu üzrə mətn mövcuddur; sahib/hüquqşünas təsdiqi və versiya/tarixli server razılıq jurnalı yoxdur. |
| Təminatçı və tariflər | PARTIAL | Usta/servis tarif API-si və admin WEB paneli kod səviyyəsində var; Production-da real provider/tarif təsdiqi və digər vertikalların qeydiyyatı yoxdur. Uydurma provider və tarif daxil edilməyib. |
| WEB–MOBILE sinxronizasiya | BLOCKED | Kod səviyyəsində ortaq Supabase hesabı və API müqavilələri mövcuddur; bu turn-da real authenticated cross-platform ssenarilər icra edilməyib. |
| WEB/MOBILE auth interfeysi | BLOCKED | Qeydiyyat formaları üçün ad, telefon, təkrarlanan parol, güc göstəricisi və hüquqi sənəd linki əlavə edilib. Telefon OTP-ni, Google OAuth-u və e-poçt çatdırılmasını canlı yoxlamaq mümkün olmayıb. Qeydiyyat metadata-sındakı legal acknowledgement sahib təsdiqli hüquqi qəbul jurnalı deyil. |

## Qanuni mətnlərin baxış sərhədi

### Sahibin təqdim etdiyi vasitəçilik müddəası — layihə

Bu bənd hüquqşünasın yekun yoxlaması və sahib təsdiqi üçün təqdim edilir; təsdiqədək saytda dərc edilən qüvvədə olan şərt kimi işlədilmir:

> A-USTA platforması müştərilərlə müstəqil xidmət təminatçıları, satıcılar və digər istifadəçilər arasında əlaqə yaradılmasını təmin edir. Tərəflər arasında birbaşa bağlanmış xidmət və alqı-satqı razılaşmalarının icrasına, xidmətin keyfiyyətinə, tərəflərin öhdəliklərinə və onların vurduğu zərərə görə müvafiq tərəflər məsuliyyət daşıyırlar. A-USTA yalnız vasitəçi kimi çıxış etdiyi əməliyyatlarda, qanunvericiliyin icazə verdiyi həddə, həmin tərəflərin müstəqil hərəkətlərinə görə məsuliyyət daşımır. Bu müddəa A-USTA-nın öz hərəkətləri və qanunla üzərinə düşən öhdəliklər üzrə məsuliyyətini istisna etmir.

Rəsmi mənbələr ilkin çərçivə kimi yoxlanıb: [Fərdi məlumatlar haqqında Qanun](https://e-qanun.az/framework/19675), [Elektron ticarət haqqında Qanun](https://frameworks.e-qanun.az/10/f_10406.html), [İstehlakçıların hüquqlarının müdafiəsi haqqında Qanun](https://frameworks.e-qanun.az/9/f_9479.html). Bu mənbələrə baxış hüquqi uyğunluq rəyi deyil. Yekun mətn və istifadəçi təsdiqi sahib və hüquqşünasın baxışından sonra ayrıca buraxılmalıdır.

## Bu işdə edilməyənlər

Production migration/DB yazısı, Render deploy/env dəyişməsi, DNS/SSL/WAF dəyişikliyi, Google provider ayarı, SMTP secret yazısı, WhatsApp nömrə transferi, real mesaj, real istifadəçi hesabı yaratmaq, bank inteqrasiyası, APK və merge edilməyib. TEST məlumatları silinməyib.

## V4.24.1 — yerli implementasiya

| Sahə | Nəticə | Təsdiq və limit |
|---|---|---|
| WhatsApp imzalı status webhook-u | PASS — kod və lokal test | `whatsapp-webhook` GET challenge və POST Meta HMAC imzasını yoxlayır; yalnız WAMID/status/timestamp saxlanır. Migration RLS ilə yalnız backend service role-a yazı verir. Deploy olunmayıb. |
| WhatsApp Business real nömrə, inbound və order bildirişləri | BLOCKED | Rəsmi nömrə, Meta WABA linki/şablonları, server sirləri və Meta webhook subscription-u yoxdur. Bu webhook mesaj mətnini qəbul etmir; `docs/WHATSAPP-OTP-SETUP.md` sahibdən lazım olan hərəkətləri sadalayır. |
| Privacy/terms layihəsi | DRAFT | `info/index.html`-dəki layihələr hüquqi review xəbərdarlığı ilə qalır; vasitəçilik müddəasının təsdiq üçün mətni bu sənəddədir. Aktiv şərt kimi dərc və ya hüquqi rəy deyil. |
| Hüquqi baxışın qeydiyyatı | PASS — kod və lokal DB testi, yalnız draft review | Signup metadata-sında `draft-2026-12-09` açıq işarəsi varsa trigger DB saatı ilə privacy/terms üçün `draft_review` sətirləri yazır; client timestamp nəzərə alınmır. Bu, hüquqi qəbul deyil. Google OAuth üçün ayrıca razılıq jurnalı yaradılmır. |
| Mövcud provider KYC | PASS — əvvəlki kod səviyyəsi | Seller verification axını dealer/store/service/usta biznes profillərini, şəxsiyyət/vergi/qeydiyyat sənədlərini və admin review-u dəstəkləyir. Bu, bütün xidmət kateqoriyalarının canlı təsdiqi deyil. |
| Provider tarif katalogı, admin API və WEB idarəetmə paneli | PASS — kod və müqavilə səviyyəsi; Chromium CI gözləyir | Yeni katalog boş başlayır, AZN-də minor unit saxlayır, tarixçə append-only-dir. Yalnız verified/active `usta` və `service` listing-ə tarif göndərilir; public oxu yalnız admin tərəfindən təsdiqlənmiş və qüvvədə olan tarif üçündür. KYC admin səhifəsində authenticated API ilə status filtri, tarixçə, qüvvəyə minmə/bitmə tarixləri, təsdiq, səbəbli imtina və dayandırma paneli var. Tariflər sifarişə avtomatik tətbiq edilmir və ilkin qiymət hazırda iş axınına qoşulmayıb. |
| Bütün provider vertikalları və real sahib təsdiqi | BLOCKED | Mövcud KYC/tarif axını usta/servis ilə məhduddur; evakuator/yükdaşıma, icarə, şarj, lizinq/sığorta, avtosalon/mağaza üçün vahid provider qeydiyyatı və real sahib təsdiqi yoxdur. Real provider və qiymət seed edilməyib. |
| WEB/MOBILE giriş interfeysi | PASS — kod səviyyəsi, live auth BLOCKED | WEB/MOBILE formaları, +994 validasiya, parol repeat/strength, layihə sənədi checkbox/linki və e-poçt təsdiq axını saxlanır. TEST/Production Google, e-poçt və real telefon təsdiqi bu mərhələdə sınaqdan keçirilməyib. |

V4.24.1 əvvəlki lokal yoxlamaları: backend `npm run typecheck` PASS; hüquqi qeydiyyat, WhatsApp statusu, tarif DB müqaviləsi və webhook testləri — 6/6 PASS. Admin panel üçün Account regression və JavaScript sintaksis yoxlamaları PASS; Chromium browser binary bu yerli mühitdə yoxdur, ona görə responsive UI testi hosted Full Regression CI-də icra olunmalıdır. Authenticated Production/TEST, real provider/tarif və WEB↔MOBILE yoxlamaları ayrıca BLOCKED olaraq qalır.
