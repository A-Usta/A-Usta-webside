# V4.22.5 canlı TEST E2E mərhələsi

## PowerShell runner

Owner-in Windows Android mühitində, repo `D:\A`-da olduqda:

```powershell
cd D:\A
.\backend\a-usta56\tools\v4222-test-runner.ps1 -LiveE2E
```

Runner əvvəlcə yalnız allowlist edilmiş A-USTA-TEST Supabase və ayrıca TEST Render originini qəbul edir. Service-role JWT gizli prompt-dan yalnız Auth bootstrap/reuse üçün alınır və tətbiq sorğularına ötürülmür. Sonra anon JWT gizli prompt-la alınır. Parollar və tokenlər terminala, JSON hesabatına və Git-ə yazılmır.

## Sahibdən tələb olunan mövcud TEST fixture-lər

- Dörd ayrı Auth identifikasiyası: müştəri, KYC-si `approved` olan aktiv `mechanic`, renter və rental owner. Runner app rolunu təyin etmir və KYC-ni təsdiqləmir.
- Müştərinin özünə məxsus mövcud avtomobil UUID-si.
- Rental owner-a məxsus, aktiv və gündəlik qiyməti olan mövcud Rent a Car listing UUID-si.
- Lokal foto qovluğunda bu 15 JPEG faylı: `problem.jpg`, `problem-2.jpg`, `problem-3.jpg`, `before.jpg`, `after.jpg`, `front.jpg`, `rear.jpg`, `left.jpg`, `right.jpg`, `interior.jpg`, `return-front.jpg`, `return-rear.jpg`, `return-left.jpg`, `return-right.jpg`, `return-interior.jpg`. Hər fayl 10 MiB-dən kiçik və JPEG magic bytes ilə uyğun olmalıdır.
- İki fərqli müsbət usta TEST quote məbləği. Bunlar yalnız usta tərəfindən təklif edilən test qiymətləridir; A-USTA ilkin hesablaması sayılmır və təsdiqlənmiş tarif faylı gələnədək ilkin qiymət `Hesablanmayıb` qalır.

`-LiveE2E` sifariş, rezervasiya, sübut şəkilləri və servis tarixçəsi yaradır. Bu sınaq qeydləri saxlanılır, silinmir. Hər hansı mərhələ uğursuz olsa, private hesabatda yaradılmış sifariş/rezervasiya identifikatorları və uğursuz mərhələ göstərilir. Eyni runner avtomatik cleanup etmir.

`-FullE2E` authenticated RLS ownership read-only yoxlamasıdır. Bu rejim lifecycle yazılarını etmir.

## Əhatə və qalan real cihaz mərhələləri

Live runner servis sifarişində problem şəkilləri, usta qəbul etməsi, ilk qiymətin rəddi, ikinci qiymətin təsdiqi, təsdiqsiz başlamanın bloklanması, əvvəl/sonra foto, iş hesabatı, avtomobil servis tarixçəsi, iki hesabdan oxunuş və təzə girişdən sonra serverdə qalmanı yoxlayır. Rent a Car-da owner təsdiqi, götürülmə/qaytarılma baxışları, 10 rakurs fotosu, mövcud/yeni zədə, iki tərəfin imzası və tarixçə yoxlanır.

85 elan və media, altı xidmət, bütün hesab ekranları, canlı WEB/MOBILE UI və fiziki telefon yoxlaması bu runner-in PASS nəticəsinə daxil deyil. Ayrı təsdiqlənmiş fixture-lər və real brauzer/cihaz sessiyası tələb olunur. İzolyasiya edilmiş PGlite 100,000 sınağı yalnız sintetik pagination ölçüsünü yoxlayır; Production tutum testi sayılmır.

## TEST APK

CI-dan sonra eyni branch/head üçün:

```powershell
.\backend\a-usta56\tools\v4222-test-runner.ps1 -BuildApk
```

Bu mərhələ mövcud `D:\AUSTA-Android` JKS və SHA-256 sertifikatını qoruyur, PR branch-in dəqiq HEAD-i və həmin HEAD-in Full Regression PASS vəziyyətini yoxlayır, `armeabi-v7a` ABI-ni təsdiqləyir. Lokal Windows/Android signing mühiti olmayan hostda APK build PASS deyil.

## Production

V4.22.5 migration paketinin yeni servis-tarixçə migration-ı V4.22.4 work-report və V4.20 maintenance prerequisites-dən sonra, TEST schema və Production drift həll olunduqdan sonra nəzərdən keçirilməlidir. Hazırkı Production `vehicle_service_records.mileage_km NOT NULL` olduğuna görə migration preflight dayanar; null-a çevirmə və ya sıfırla doldurma avtomatik edilmir. Production backup, mövcud 7 elanın 30 günlük təsiri və ayrıca sahib təsdiqi tələb olunur.
