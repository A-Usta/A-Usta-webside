# V4.22.5 canlı TEST E2E mərhələsi

## PowerShell runner

Owner-in Windows mühitində, repo `D:\A`-da olduqda:

```powershell
cd D:\A
.\backend\a-usta56\tools\v4222-test-runner.ps1 -LiveE2E
```

`-LiveE2E` mövcud TEST hesablarına daxil olur; service-role açarı ilə yeni Auth istifadəçisi yaratmır və heç bir tətbiq rolunu/KYC təsdiqini dəyişmir. Müştəri, usta, renter və icarə sahibi e-poçtları adi prompt-da, şifrələri gizli prompt-da bir dəfəlik alınır; qısaömürlü actor faylı cari Windows istifadəçisinin ACL-i ilə qorunur və run bitəndə silinir. TEST anon JWT də gizli prompt-la alınır. Açarlar, şifrələr və JWT-lər terminala və hesabat JSON-una yazılmır.

## Sahibdən tələb olunan mövcud TEST fixture-lər

- Dörd ayrı aktiv TEST Auth identifikasiyası: `customer` və `renter` profilləri `customer`, `mechanic` profili `mechanic` rolunda olmalıdır. Usta üçün hazırkı eligibility source-of-truth olan aktiv `usta` provider elanı və ona bağlı `seller_profiles.status=active`, `verification_status=verified` tələb olunur. Rental owner öz aktiv, qiymətli Rent a Car elanının sahibi olmalıdır. E2E runner rol və təsdiq təyin etmir.
- Müştərinin özünə məxsus avtomobil UUID-si. UUID boş buraxılarsa runner faktiki marka, model, il, yanacaq növü və yürüşü soruşur, müştərinin hesabında xüsusi `A-USTA V4.22.5 TEST E2E vehicle` qeydi olan avtomobili RLS vasitəsilə idempotent yaradır və saxlayır. VIN və nömrə daxil edilmir.
- Rental owner-a məxsus, aktiv və gündəlik qiyməti olan mövcud Rent a Car listing. UUID boş buraxıldıqda yalnız həmin owner üçün bir aktiv uyğun elan tapılarsa avtomatik seçilir; bir neçə uyğundursa UUID tələb olunur.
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
