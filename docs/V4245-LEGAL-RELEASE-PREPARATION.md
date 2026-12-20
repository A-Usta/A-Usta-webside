# V4.24.5 — hüquqi sənədlərin nəşrə hazırlıq qeydi

**Status:** hüquqi baxış üçün layihə; qüvvədə olan şərt deyil. Nəşr və istifadəçidən qəbul tələb etmək bloklanıb.

## Sənəd identifikasiyası

| Sənəd | Hazırkı versiya | Təsdiq tarixi | Qüvvəyə minmə |
|---|---|---|---|
| İstifadə şərtləri | `draft-2026-12-09` | Yoxdur — sahib/hüquqşünas təsdiq etməyib | Təyin edilməyib |
| Məxfilik siyasəti | `draft-2026-12-09` | Yoxdur — sahib/hüquqşünas təsdiq etməyib | Təyin edilməyib |

Saytdakı layihə xəbərdarlıqları saxlanılır. Hazırkı server qeydi yalnız layihənin nəzərdən keçirildiyini göstərir; hüquqi şərtlərin qəbul edilməsi deyil.

## Müstəqil tərəflər arasındakı əməliyyatlar

İstifadə şərtləri layihəsində A-USTA-nın müstəqil tərəflər arasında razılaşdırılan xidmət, icarə və alqı-satqı əməliyyatlarında vasitəçi platforma rolu göstərilir. Tərəflərin xidmətin keyfiyyəti və icrası, təhvil, ödəniş və razılaşdırılmış şərtlər, həmçinin öz hərəkət və hərəkətsizliyinə görə məsuliyyəti qanunvericiliyin icazə verdiyi çərçivədə ifadə edilir. Mətn A-USTA-nın qanunla müəyyən edilən öhdəliklərini, istifadəçinin məcburi hüquqlarını və A-USTA-nın ayrıca üzərinə götürdüyü öhdəlikləri istisna etmir. Hüquqşünas bu bölgünü tətbiq olunan yerli qanunvericiliklə tutuşdurmalıdır.

## Gələcək təsdiq və razılıq qeydi

Layihənin baxış qeydi və gələcək qüvvədə olan şərtlərin qəbulu ayrı hadisələrdir. Hazırkı `austa_private.legal_document_acknowledgements` qeydi yalnız `draft_review` üçündür. Hüquqi təsdiqdən sonra ayrıca razılıq mexanizmi hazırlanarkən ən azı bunlar bağlanmalıdır:

- sənəd açarı (`terms` / `privacy`), təsdiqlənmiş versiya və mətnin SHA-256 izi;
- sahib/hüquqşünas təsdiq vaxtı və qüvvəyə minmə vaxtı;
- istifadəçinin açıq təsdiq əməliyyatı (checkbox/qəbul düyməsi) və server vaxtı ilə qeydə alınmış zaman;
- qəbul edilən sənəd versiyası ilə həmin vaxt göstərilən mətnin uyğunluğu;
- qəbul etməyən istifadəçiyə tətbiq ediləcək davranış və dəyişikliklər üçün yenidən razılıq qaydası.

Gələcək razılıq cədvəli layihə baxış cədvəlindən ayrı saxlanmalı, istifadəçi tərəfindən yazıla bilməməli və tarix/versiya dəyərləri serverdən götürülməlidir. Şəxsi IP və cihaz izlərini yalnız hüquqi əsas, zərurət və saxlanma müddəti təsdiq edilərsə toplamaq lazımdır. Təsdiq olmadan razılıq hadisəsi qeydə alınmır və mövcud hesablar geriyə qüvvə ilə qəbul etmiş sayılmır.

## Nəşrdən əvvəl tələb olunan qərarlar

1. Hüquqşünas məxfilik, məsuliyyət, istehlakçı hüquqları, vasitəçilik və elektron razılıq mətnini yoxlamalıdır.
2. Sahib dəqiq sənəd versiyasını, təsdiq və qüvvəyə minmə tarixini yazılı təsdiqləməlidir.
3. Yalnız bundan sonra gələcək razılıq sxemi, istifadəçi axını və qüvvədə olan sənəd kimi təqdimetmə ayrıca PR/işlə hazırlanmalıdır.

Bu qeydin özü hüquqi rəy, təsdiq, nəşr və ya istifadəçi razılığı deyil.
