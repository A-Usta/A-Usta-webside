// Translate known contract errors; do not disclose raw server or browser messages.
const cabinetMessages: Record<string,string>={"Authentication required": "Əvvəlcə hesabınıza daxil olun.", "Invalid business profile": "Biznes profilinin məlumatlarını düzgün doldurun.", "An open application already exists for this sector": "Bu fəaliyyət sahəsi üzrə açıq müraciətiniz var. Mövcud kabinetə daxil olun.", "Business profile unavailable": "Biznes profili əlçatan deyil. Hesabınızı yoxlayın.", "Consent required": "İctimai paylaşım seçimini yoxlayın.", "Business sector cannot be changed": "Biznesin fəaliyyət sahəsi dəyişdirilə bilməz.", "Invalid provider registration or missing private document": "Qeydiyyat məlumatlarını və şəxsiyyət sənədini yoxlayın.", "Application already submitted or approved": "Müraciət artıq göndərilib və ya təsdiqlənib. Statusu yeniləyin.", "Active compatible account required": "Bu əməliyyat üçün aktiv və uyğun hesab tələb olunur."};
const localCabinetMessages=new Set(["Hesab dəyişib.", "Hesab dəyişib. Bölməni yenidən açın.", "Kabinetin yaradılması təsdiqlənmədi.", "Biznes yaradılması təsdiqlənmədi.", "JPEG, PNG və ya WebP şəkli seçin (maks. 10 MB).", "Loqo uyğun deyil.", "Biznes təsdiqlənməyib.", "Elan biznesə məxsus deyil.", "Biznes təsdiqlənməyib və ya fəaliyyət sahəsi seçilməyib.", "JPEG, PNG və WebP şəkli seçin (maksimum 10 MB).", "Şəkil faylının məzmunu uyğun deyil.", "Bütün xanaları düzgün doldurun; FIN 7 simvol, telefon +994 formatında olmalıdır.", "Şəxsiyyət sənədi yüklənmədi.", "Müraciət saxlanılmadı. Statusu yeniləyib təkrar yoxlayın.", "Peşəkar hesab məlumatları yüklənmədi.", "JPEG, PNG və WebP şəkli seçin.", "Şəkil maksimum 10 MB olmalıdır.", "Şəkil oxunmadı.", "Fayl boş ola bilməz və 10 MB həddini keçməməlidir.", "Fayl ölçüsü seçici məlumatı ilə uyğun gəlmir.", "Faylın məzmunu seçilmiş növə uyğun deyil.", "JPEG, PNG, WebP və PDF faylları dəstəklənir.", "PDF faylının sonu natamamdır. Başqa fayl seçin."]);
export function cabinetError(error: unknown,fallback: string='Əməliyyat alınmadı. Bir az sonra yenidən cəhd edin.'){
 const e=error as {message?: unknown;code?: unknown}|null|undefined;
 const message=typeof e?.message==='string'?e.message:'';
 if(Object.prototype.hasOwnProperty.call(cabinetMessages,message))return cabinetMessages[message];
 if(localCabinetMessages.has(message))return message;
 const code=String(e?.code||'');
 if(['PGRST202','PGRST205','42883','42P01','42703'].includes(code))return 'Bölmə müvəqqəti əlçatan deyil. Bir az sonra yenidən yoxlayın.';
 if(code==='PGRST301')return 'Sessiya bitib. Hesabınıza yenidən daxil olun.';
 if(code==='42501')return 'Bu əməliyyata hesabınız üçün icazə verilmir. Dəstəyə müraciət edin.';
 if(code==='23505')return 'Bu məlumat artıq mövcuddur. Siyahını yeniləyin.';
 if(code==='22023')return 'Daxil etdiyiniz məlumatları yoxlayın.';
 if(code==='40001')return 'Məlumat dəyişib. Statusu yeniləyib təkrar yoxlayın.';
 return fallback;
}
