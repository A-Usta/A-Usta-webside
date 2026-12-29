/** Mobile parity with assets/marketplace/listing-attributes.js.
 * Public answers share the existing description/about format, not private details.
 * Keep the catalog byte-for-value compatible with the Web contract.
 */
export type PublicQuestion = [string,string,'number'|'date'|'select'|'text',string[]?];
const catalog: Record<string,PublicQuestion[]> = {
  "cars": [
    ["order_type","Satış növü","select",["Hazır avtomobil","Sifarişlə"]],
    [
      "history",
      "Servis tarixçəsi mövcuddur",
      "select",
      [
        "Bəli",
        "Xeyr"
      ]
    ],
    [
      "inspection",
      "Texniki baxışın bitmə tarixi",
      "date"
    ],
    [
      "owners",
      "Əvvəlki sahiblərin sayı",
      "number"
    ]
  ],
  "rent": [
    [
      "min_days",
      "Minimum icarə müddəti (gün)",
      "number"
    ],
    [
      "min_age",
      "Minimum sürücü yaşı",
      "number"
    ],
    [
      "daily_limit",
      "Günlük yürüş limiti (km)",
      "number"
    ],
    [
      "insurance",
      "Sığorta daxildir",
      "select",
      [
        "Bəli",
        "Xeyr"
      ]
    ],
    [
      "delivery",
      "Ünvana çatdırılma",
      "select",
      [
        "Bəli",
        "Xeyr"
      ]
    ]
  ],
  "moto": [
    ["order_type","Satış növü","select",["Hazır avtomobil","Sifarişlə"]],
    ["credit","Kredit mümkündür","select",["Bəli","Xeyr"]],
    ["barter","Barter mümkündür","select",["Bəli","Xeyr"]],
    ["vin_present","VIN-kod mövcuddur","select",["Bəli","Xeyr"]],
    [
      "engine_cc",
      "Mühərrik həcmi (sm³)",
      "number"
    ],
    [
      "power",
      "Mühərrik gücü (a.g.)",
      "number"
    ],
    [
      "fuel",
      "Yanacaq növü",
      "select",
      [
        "Benzin",
        "Dizel",
        "Elektrik",
        "Hibrid",
        "Qaz"
      ]
    ],
    [
      "gearbox",
      "Sürətlər qutusu",
      "select",
      [
        "Mexaniki",
        "Avtomat",
        "Variator",
        "Robot"
      ]
    ],
    [
      "drive",
      "Ötürücü",
      "select",
      [
        "Arxa",
        "Ön",
        "Tam"
      ]
    ],
    [
      "color",
      "Rəng",
      "text"
    ],
    [
      "seats",
      "Yerlərin sayı",
      "number"
    ],
    [
      "damage",
      "Vəziyyəti",
      "select",
      [
        "Vuruğu yoxdur",
        "Vuruğu var",
        "Zədəlidir",
        "Bərpa olunub"
      ]
    ],
    [
      "paint",
      "Rənglənib",
      "select",
      [
        "Bəli",
        "Xeyr"
      ]
    ],
    [
      "market",
      "Hansı bazar üçün yığılıb",
      "text"
    ],
    [
      "cooling",
      "Soyutma sistemi",
      "select",
      [
        "Hava",
        "Maye",
        "Yağ"
      ]
    ],
    [
      "stroke",
      "Mühərrik tipi",
      "select",
      [
        "2 takt",
        "4 takt",
        "Elektrik"
      ]
    ]
  ],
  "parts": [
    [
      "manufacturer",
      "Hissə istehsalçısı",
      "text"
    ],
    [
      "part_code",
      "İstehsalçı kodu",
      "text"
    ],
    [
      "origin",
      "İstehsal ölkəsi",
      "text"
    ],
    [
      "warranty",
      "Zəmanət müddəti",
      "text"
    ],
    [
      "delivery",
      "Çatdırılma mövcuddur",
      "select",
      [
        "Bəli",
        "Xeyr"
      ]
    ]
  ],
  "accessories": [
    [
      "manufacturer",
      "İstehsalçı",
      "text"
    ],
    [
      "material",
      "Material",
      "text"
    ],
    [
      "color",
      "Rəng",
      "text"
    ],
    [
      "compatibility",
      "Uyğun avtomobillər",
      "text"
    ],
    [
      "warranty",
      "Zəmanət müddəti",
      "text"
    ]
  ],
  "special": [
    [
      "engine_cc",
      "Mühərrik həcmi (sm³)",
      "number"
    ],
    [
      "power",
      "Mühərrik gücü (a.g.)",
      "number"
    ],
    [
      "fuel",
      "Yanacaq növü",
      "select",
      [
        "Dizel",
        "Benzin",
        "Elektrik"
      ]
    ],
    [
      "capacity",
      "Yükgötürmə qabiliyyəti (kq)",
      "number"
    ],
    [
      "reach",
      "İş hündürlüyü (m)",
      "number"
    ]
  ],
  "bus": [
    [
      "engine_cc",
      "Mühərrik həcmi (sm³)",
      "number"
    ],
    [
      "power",
      "Mühərrik gücü (a.g.)",
      "number"
    ],
    [
      "fuel",
      "Yanacaq növü",
      "select",
      [
        "Benzin",
        "Dizel",
        "Elektrik",
        "Hibrid",
        "Qaz"
      ]
    ],
    [
      "gearbox",
      "Sürətlər qutusu",
      "select",
      [
        "Mexaniki",
        "Avtomat",
        "Variator",
        "Robot"
      ]
    ],
    [
      "drive",
      "Ötürücü",
      "select",
      [
        "Arxa",
        "Ön",
        "Tam"
      ]
    ],
    [
      "color",
      "Rəng",
      "text"
    ],
    [
      "seats",
      "Yerlərin sayı",
      "number"
    ],
    [
      "damage",
      "Vəziyyəti",
      "select",
      [
        "Vuruğu yoxdur",
        "Vuruğu var",
        "Zədəlidir",
        "Bərpa olunub"
      ]
    ],
    [
      "paint",
      "Rənglənib",
      "select",
      [
        "Bəli",
        "Xeyr"
      ]
    ],
    [
      "market",
      "Hansı bazar üçün yığılıb",
      "text"
    ],
    [
      "doors",
      "Qapıların sayı",
      "number"
    ],
    [
      "standing",
      "Ayaqüstü sərnişin tutumu",
      "number"
    ]
  ],
  "water": [
    [
      "length",
      "Uzunluq (m)",
      "number"
    ],
    [
      "width",
      "En (m)",
      "number"
    ],
    [
      "power",
      "Mühərrik gücü (a.g.)",
      "number"
    ],
    [
      "passengers",
      "Sərnişin tutumu",
      "number"
    ],
    [
      "hull",
      "Korpus materialı",
      "text"
    ]
  ],
  "caravan": [
    [
      "length",
      "Uzunluq (m)",
      "number"
    ],
    [
      "weight",
      "Çəki (kq)",
      "number"
    ],
    [
      "seats",
      "Yerlərin sayı",
      "number"
    ],
    [
      "bathroom",
      "Sanitar qovşaq",
      "select",
      [
        "Bəli",
        "Xeyr"
      ]
    ],
    [
      "kitchen",
      "Mətbəx",
      "select",
      [
        "Bəli",
        "Xeyr"
      ]
    ],
    [
      "heating",
      "İsitmə sistemi",
      "select",
      [
        "Bəli",
        "Xeyr"
      ]
    ]
  ],
  "trailer": [
    [
      "axles",
      "Oxların sayı",
      "number"
    ],
    [
      "length",
      "Uzunluq (m)",
      "number"
    ],
    [
      "width",
      "En (m)",
      "number"
    ],
    [
      "weight",
      "Boş çəki (kq)",
      "number"
    ],
    [
      "brakes",
      "Əyləc sistemi",
      "text"
    ]
  ],
  "plate": [
    [
      "vehicle_type",
      "Nəqliyyat vasitəsinin növü",
      "select",
      [
        "Avtomobil",
        "Motosiklet",
        "Qoşqu"
      ]
    ],
    [
      "transfer",
      "Rəsmiləşdirmə şərtləri",
      "text"
    ],
    [
      "fees",
      "Rəsmiləşdirmə xərcləri qiymətə daxildir",
      "select",
      [
        "Bəli",
        "Xeyr"
      ]
    ]
  ],
  "dealer": [
    [
      "official",
      "Rəsmi distribütor",
      "select",
      [
        "Bəli",
        "Xeyr"
      ]
    ],
    [
      "warranty",
      "Zəmanət şərtləri",
      "text"
    ],
    [
      "test_drive",
      "Test sürüşü",
      "select",
      [
        "Bəli",
        "Xeyr"
      ]
    ],
    [
      "trade_in",
      "Trade-in mövcuddur",
      "select",
      [
        "Bəli",
        "Xeyr"
      ]
    ]
  ],
  "service": [
    [
      "booking",
      "Əvvəlcədən qeydiyyat",
      "select",
      [
        "Bəli",
        "Xeyr"
      ]
    ],
    [
      "warranty",
      "İşə zəmanət şərtləri",
      "text"
    ],
    [
      "diagnostics",
      "Kompüter diaqnostikası",
      "select",
      [
        "Bəli",
        "Xeyr"
      ]
    ],
    [
      "payment",
      "Ödəniş üsulları",
      "text"
    ]
  ],
  "usta": [
    [
      "mobile",
      "Ünvana gəlir",
      "select",
      [
        "Bəli",
        "Xeyr"
      ]
    ],
    [
      "brands",
      "Xidmət göstərilən markalar",
      "text"
    ],
    [
      "warranty",
      "İşə zəmanət şərtləri",
      "text"
    ],
    [
      "payment",
      "Ödəniş üsulları",
      "text"
    ]
  ],
  "leasing": [
    [
      "early_payment",
      "Erkən ödəniş şərtləri",
      "text"
    ],
    [
      "approval",
      "Müraciətə baxılma müddəti",
      "text"
    ],
    [
      "security",
      "Təminat tələbləri",
      "text"
    ]
  ],
  "insurance": [
    [
      "territory",
      "Sığortanın ərazi əhatəsi",
      "text"
    ],
    [
      "assistance",
      "Yolda yardım daxildir",
      "select",
      [
        "Bəli",
        "Xeyr"
      ]
    ],
    [
      "claims",
      "Sığorta hadisəsinin bildiriş qaydası",
      "text"
    ]
  ],
  "sober_driver": [
    [
      "vehicles",
      "İdarə edilən nəqliyyat növləri",
      "text"
    ],
    [
      "payment",
      "Ödəniş üsulları",
      "text"
    ],
    [
      "cancellation",
      "Ləğv şərtləri",
      "text"
    ]
  ]
};
for(const type of ['cars','rent','moto','special','bus','water','caravan','trailer']){
 const fields=catalog[type];
 fields.push(['insurance_present','Sığorta mövcuddur','select',['Bəli','Xeyr']],['insurance_expires','Sığortanın bitmə tarixi','date'],['inspection_present','Texniki baxış mövcuddur','select',['Bəli','Xeyr']]);
 if(!fields.some(f=>f[0]==='inspection'))fields.push(['inspection','Texniki baxışın bitmə tarixi','date']);
 if(!['cars','moto','bus'].includes(type))fields.push(['damage','Vəziyyəti','select',['Vuruğu yoxdur','Vuruğu var','Zədəlidir','Bərpa olunub']]);
}
const marker='\n\nA-USTA xüsusiyyətləri (v1):\n';
export const publicQuestionKey=(id:string)=>'v429_'+id;
const historicalQuestions=(type:string):PublicQuestion[]=>catalog[type]||[];
export const publicQuestions=(type:string):PublicQuestion[]=>historicalQuestions(type).filter(f=>!['order_type','official','insurance_present','inspection_present','insurance'].includes(f[0]));
function validDate(value:string){if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const date=new Date(value+'T00:00:00Z');return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value;}
const valid=(f:PublicQuestion,value:string)=>value.length>0&&value.length<=180&&!/[\r\n\x00-\x1f]/.test(value)&&(f[2]!=='number'||(/^\d+(?:[.,]\d+)?$/.test(value)&&Number.isFinite(Number(value.replace(',','.')))&&Number(value.replace(',','.'))<=1000000000))&&(f[2]!=='date'||validDate(value))&&(f[2]!=='select'||Boolean(f[3]?.includes(value)));
export function parsePublicAnswers(type:string,value:unknown):{text:string;answers:Record<string,string>} {
 const text=typeof value==='string'?value:'',index=text.lastIndexOf(marker);
 if(index<0)return {text,answers:{}};
 const answers:Record<string,string>={},allowed=new Map(historicalQuestions(type).map(f=>[f[1],f]));
 for(const line of text.slice(index+marker.length).split('\n')){
  const i=line.indexOf(': '),f=allowed.get(line.slice(0,i));
  if(i<0||!f||Object.prototype.hasOwnProperty.call(answers,f[0]))return {text,answers:{}};
  const value=line.slice(i+2);if(!valid(f,value))return {text,answers:{}};answers[f[0]]=value;
 }
 return {text:text.slice(0,index),answers};
}
export function preparePublicAnswers(type:string,values:Record<string,string>):Record<string,string>{
 const previous=parsePublicAnswers(type,values.description),rows:string[]=[];
 for(const f of publicQuestions(type)){
  const field=publicQuestionKey(f[0]),raw=values[field];if(raw===undefined)continue;
  const value=String(raw??'').trim();if(!value)continue;
  if(!valid(f,value))throw Object.assign(new Error(f[1]+': düzgün cavab daxil edin.'),{field});
  rows.push(f[1]+': '+value);
 }
 if(!publicQuestions(type).some(f=>Object.prototype.hasOwnProperty.call(values,publicQuestionKey(f[0]))))return values;
 return {...values,description:previous.text+(rows.length?marker+rows.join('\n'):'')};
}
export function hydratePublicAnswers(type:string,value:unknown):Record<string,string>{
 const parsed=parsePublicAnswers(type,value),result:Record<string,string>={description:parsed.text};
 for(const f of publicQuestions(type))result[publicQuestionKey(f[0])]=parsed.answers[f[0]]||'';
 return result;
}
export function publicAnswerRows(type:string,value:unknown):[string,string][]{
 const parsed=parsePublicAnswers(type,value);
 return publicQuestions(type).filter(f=>Boolean(parsed.answers[f[0]])).map(f=>[f[1],parsed.answers[f[0]]]);
}
