export type MaintenanceGroup = 'engine'|'transmission'|'brakes'|'suspension'|'tires'|'cooling'|'electrical'|'electric_hybrid'|'other';
export type Powertrain = 'combustion'|'hybrid'|'electric'|'unknown';
export type MaintenanceItem = { key:string; label:string; group:MaintenanceGroup; excludes?:Powertrain[]; only?:Powertrain[] };

// Manufacturer intervals are deliberately not embedded here. Each reminder uses
// the interval selected by the vehicle owner or supplied by the manufacturer.
export const MAINTENANCE_ITEMS: readonly MaintenanceItem[] = [
  {key:'engine_oil',label:'Mühərrik yağı',group:'engine',excludes:['electric']},
  {key:'oil_filter',label:'Yağ filtri',group:'engine',excludes:['electric']},
  {key:'air_filter',label:'Hava filtri',group:'engine',excludes:['electric']},
  {key:'fuel_filter',label:'Yanacaq filtri',group:'engine',excludes:['electric']},
  {key:'spark_plugs',label:'Alışdırma şamları',group:'engine',excludes:['electric']},
  {key:'timing_belt',label:'Zamanlama kəməri',group:'engine',excludes:['electric']},
  {key:'timing_chain',label:'Zamanlama zənciri',group:'engine',excludes:['electric']},
  {key:'accessory_belt',label:'Generator kəməri',group:'engine',excludes:['electric']},
  {key:'engine_diagnostics',label:'Mühərrik diaqnostikası',group:'engine',excludes:['electric']},
  {key:'fuel_system',label:'Yanacaq sistemi',group:'engine',excludes:['electric']},
  {key:'automatic_transmission_oil',label:'Avtomatik sürətlər qutusu yağı',group:'transmission',excludes:['electric']},
  {key:'manual_transmission_oil',label:'Mexaniki sürətlər qutusu yağı',group:'transmission',excludes:['electric']},
  {key:'transmission_filter',label:'Sürətlər qutusu filtri',group:'transmission',excludes:['electric']},
  {key:'differential_oil',label:'Diferensial yağı',group:'transmission'},
  {key:'transfer_case_oil',label:'Razdatka yağı',group:'transmission'},
  {key:'clutch_system',label:'Mufta sistemi',group:'transmission',excludes:['electric']},
  {key:'front_brake_pads',label:'Ön əyləc bəndləri',group:'brakes'},
  {key:'rear_brake_pads',label:'Arxa əyləc bəndləri',group:'brakes'},
  {key:'front_brake_discs',label:'Ön əyləc diskləri',group:'brakes'},
  {key:'rear_brake_discs',label:'Arxa əyləc diskləri',group:'brakes'},
  {key:'brake_fluid',label:'Əyləc mayesi',group:'brakes'},
  {key:'brake_inspection',label:'Əyləc sisteminin yoxlanılması',group:'brakes'},
  {key:'shock_absorbers',label:'Amortizatorlar',group:'suspension'},
  {key:'springs',label:'Yaylar',group:'suspension'},
  {key:'ball_joints',label:'Şaravoylar',group:'suspension'},
  {key:'bushings',label:'Saylentbloklar',group:'suspension'},
  {key:'stabilizers',label:'Stabilizatorlar',group:'suspension'},
  {key:'steering_system',label:'Sükan sistemi',group:'suspension'},
  {key:'power_steering_fluid',label:'Hidravlik sükan mayesi',group:'suspension'},
  {key:'wheel_bearings',label:'Təkər podşipnikləri',group:'suspension'},
  {key:'tire_replacement',label:'Təkərlərin dəyişdirilməsi',group:'tires'},
  {key:'seasonal_tires',label:'Mövsümi təkər dəyişimi',group:'tires'},
  {key:'wheel_balance',label:'Təkər balansı',group:'tires'},
  {key:'wheel_alignment',label:'Razval',group:'tires'},
  {key:'tire_pressure',label:'Təkər təzyiqinin yoxlanılması',group:'tires'},
  {key:'tire_rotation',label:'Təkərlərin rotasiyası',group:'tires'},
  {key:'coolant',label:'Antifriz',group:'cooling'},
  {key:'radiator',label:'Radiator',group:'cooling'},
  {key:'water_pump',label:'Su pompası',group:'cooling'},
  {key:'thermostat',label:'Termostat',group:'cooling'},
  {key:'ac_refrigerant',label:'Kondisioner qazı',group:'cooling'},
  {key:'cabin_filter',label:'Salon filtri',group:'cooling'},
  {key:'ac_inspection',label:'Kondisioner sisteminin yoxlanılması',group:'cooling'},
  {key:'battery_12v',label:'12V akkumulyator',group:'electrical'},
  {key:'alternator',label:'Generator',group:'electrical',excludes:['electric']},
  {key:'starter',label:'Starter',group:'electrical',excludes:['electric']},
  {key:'lighting',label:'İşıqlandırma sistemi',group:'electrical'},
  {key:'electrical_diagnostics',label:'Elektrik sisteminin diaqnostikası',group:'electrical'},
  {key:'hv_battery_diagnostics',label:'Yüksək gərginlikli batareyanın diaqnostikası',group:'electric_hybrid',only:['electric','hybrid']},
  {key:'battery_soh',label:'Batareyanın sağlamlıq göstəricisi (SOH)',group:'electric_hybrid',only:['electric','hybrid']},
  {key:'battery_cooling',label:'Batareyanın soyutma sistemi',group:'electric_hybrid',only:['electric','hybrid']},
  {key:'charging_port',label:'Şarj portunun yoxlanılması',group:'electric_hybrid',only:['electric','hybrid']},
  {key:'inverter',label:'İnverter sistemi',group:'electric_hybrid',only:['electric','hybrid']},
  {key:'reducer_oil',label:'Reduktor yağı',group:'electric_hybrid',only:['electric','hybrid']},
  {key:'hybrid_diagnostics',label:'Hibrid sistemin diaqnostikası',group:'electric_hybrid',only:['hybrid']},
  {key:'wipers',label:'Şüşəsilənlər',group:'other'},
  {key:'inspection',label:'Texniki baxış',group:'other'},
  {key:'mandatory_insurance',label:'İcbari sığorta',group:'other'},
  {key:'casco_insurance',label:'KASKO sığortası',group:'other'},
  {key:'warranty',label:'Zəmanət müddəti',group:'other'},
  {key:'lpg_inspection',label:'Qaz avadanlığının texniki baxışı',group:'other'},
  {key:'custom',label:'Digər — öz servis növüm',group:'other'},
] as const;

export function inferPowertrain(fuelType?:string|null):Powertrain {
  const fuel=(fuelType||'').toLocaleLowerCase('az-AZ');
  if(/hybrid|hibrid|plug.?in/.test(fuel))return 'hybrid';
  if(/electric|elektrik|ev$/.test(fuel))return 'electric';
  if(/petrol|gasoline|benzin|diesel|dizel|lpg|cng|qaz/.test(fuel))return 'combustion';
  return 'unknown';
}

export function maintenanceItemsForPowertrain(fuelType?:string|null) {
  const type=inferPowertrain(fuelType);
  return MAINTENANCE_ITEMS.filter(item=>!item.only||item.only.includes(type)).filter(item=>type==='unknown'||!item.excludes?.includes(type));
}

export type ReminderStatus='vaxti_catmayib'|'yaxinlasir'|'catib'|'gecikib'|'tamamlanib'|'namelum';
export function reminderStatus(input:{completed_at?:string|null;next_service_date?:string|null;next_service_mileage_km?:number|null;notify_days?:number[]|null;notify_km?:number[]|null},currentMileage?:number|null,today=new Date().toISOString().slice(0,10)):ReminderStatus {
  if(input.completed_at)return 'tamamlanib';
  const km=Number.isInteger(input.next_service_mileage_km)?Number(input.next_service_mileage_km):null;
  const date=input.next_service_date||null;
  if(!date&&km===null)return 'namelum';
  const late=(date!==null&&date<today)||(km!==null&&currentMileage!=null&&currentMileage>km);
  if(late)return 'gecikib';
  const due=(date!==null&&date<=today)||(km!==null&&currentMileage===km);
  if(due)return 'catib';
  const days=date?Math.ceil((Date.parse(`${date}T00:00:00Z`)-Date.parse(`${today}T00:00:00Z`))/86400000):null;
  const kmLeft=km!==null&&currentMileage!=null?km-currentMileage:null;
  const selectedDays=Math.max(0,...(input.notify_days||[]));
  const selectedKm=Math.max(0,...(input.notify_km||[]));
  if((days!==null&&selectedDays>0&&days<=selectedDays)||(kmLeft!==null&&selectedKm>0&&kmLeft<=selectedKm))return 'yaxinlasir';
  return date||km!==null?'vaxti_catmayib':'namelum';
}

export function remainingDistance(nextKm:number|null|undefined,currentKm:number|null|undefined):number|null {
  if(!Number.isInteger(nextKm)||!Number.isInteger(currentKm))return null;
  return Math.max(0,Number(nextKm)-Number(currentKm));
}

// Accept local date entry without passing ambiguous strings to Date.parse or PostgreSQL.
export function normalizeServiceDate(value:string|null|undefined):string|null {
  const input=value?.trim()||'';
  const iso=input.match(/^(\d{4})([-./])(\d{1,2})\2(\d{1,2})$/);
  const local=input.match(/^(\d{1,2})([./-])(\d{1,2})\2(\d{4})$/);
  if(!iso&&!local)return null;
  const year=iso?iso[1]:local![4],month=(iso?iso[3]:local![3]).padStart(2,'0'),day=(iso?iso[4]:local![1]).padStart(2,'0');
  const canonical=year+'-'+month+'-'+day;
  const time=Date.parse(canonical+'T00:00:00Z');
  return Number(year)>0&&Number.isFinite(time)&&new Date(time).toISOString().slice(0,10)===canonical?canonical:null;
}
export function todayBaku():string {
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Baku',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(part=>[part.type,part.value]));
  return parts.year+'-'+parts.month+'-'+parts.day;
}

export function nextServiceFromInterval(lastKm:number|null,lastDate:string|null,intervalKm:number|null,intervalDays:number|null) {
  const validKm=Number.isInteger(lastKm)&&Number.isInteger(intervalKm)&&Number(intervalKm)>0?Number(lastKm)+Number(intervalKm):null;
  let validDate:string|null=null;
  const normalized=normalizeServiceDate(lastDate);
  if(normalized&&Number.isInteger(intervalDays)&&Number(intervalDays)>0){const parsed=new Date(`${normalized}T00:00:00Z`);parsed.setUTCDate(parsed.getUTCDate()+Number(intervalDays));if(Number.isFinite(parsed.getTime()))validDate=normalizeServiceDate(parsed.toISOString().slice(0,10));}
  return {next_service_mileage_km:validKm,next_service_date:validDate};
}
