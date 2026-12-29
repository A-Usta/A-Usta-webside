// Advisory visual classification. Do not infer identity, ownership, VIN,
// registration, exact model year or condition from an image alone.
export const categoryRules = {
 cars:'Passenger vehicle; compare visible make/model when recognizable; interior and detail views are legitimate.',
 rent:'Rental passenger vehicle; compare visible make/model; interior and detail views are legitimate.',
 parts:'Automotive spare part or relevant packaging; compare the described part and brand if evident.',
 accessories:'Automotive accessory or relevant packaging; compare the described product.',
 moto:'Motorcycle, moped, scooter, quad or other motorbike; compare visible make/model.',
 special:'Special-purpose commercial or construction machinery; compare stated equipment type.',
 bus:'Bus or minibus; compare the declared vehicle type and visible make/model.',
 water:'Boat or other watercraft; compare the declared vessel type.',
 caravan:'Camper, motorhome or caravan; compare the declared type.',
 trailer:'Trailer or semitrailer; compare the declared trailer type.',
 plate:'Vehicle registration plate or relevant plate photo; never transcribe the registration number.',
 service:'Automotive workshop, service equipment or relevant business presentation; appropriate branding is allowed.',
 usta:'Automotive repair work, tools, workshop or relevant service presentation; avoid identifying people.',
 dealer:'Vehicle dealership, inventory, showroom or relevant business logo/banner; appropriate branding is allowed.',
 leasing:'Vehicle leasing business or relevant service presentation; appropriate branding is allowed; no claim of legal authorization.',
 insurance:'Automotive insurance business or relevant service presentation; appropriate branding is allowed; no claim of legal authorization.',
 sober_driver:'Designated driver service or relevant business presentation; appropriate branding is allowed; avoid identifying people.',
} as const;
export type Category=keyof typeof categoryRules;
const subjects=['match','mismatch','uncertain'] as const;
const issues=['none','screenshot','advertising','unrelated','unsafe','poor_quality','uncertain','unavailable'] as const;
export type Finding={image:number;subject:typeof subjects[number];issue:typeof issues[number]};
const internalEndpoints={
 xnhxneziasqthkhhntkv:'http://austa-listing-vision-test:10000/classify',
 yafpnqcoyvoclmxdlxxc:'http://austa-listing-vision-prod:10000/classify',
} as const;
type VisionConfig={endpoint:typeof internalEndpoints[keyof typeof internalEndpoints];token:string};
export function configuredVision(env:NodeJS.ProcessEnv=process.env):VisionConfig|null{
 const ref=env.LISTING_REVIEW_PROJECT_REF,token=env.LISTING_REVIEW_LOCAL_VISION_TOKEN?.trim();
 if(env.LISTING_REVIEW_LOCAL_VISION_ENABLED!=='true'||!ref||!Object.hasOwn(internalEndpoints,ref)||!token||token.length<32)return null;
 const endpoint=internalEndpoints[ref as keyof typeof internalEndpoints];
 if(env.SUPABASE_URL!==`https://${ref}.supabase.co`||env.LISTING_REVIEW_LOCAL_VISION_URL!==endpoint)return null;
 return {endpoint,token};
}
// User-supplied description is untrusted data. Do not send contact details,
// exact registration numbers, VINs, owner ID, email or freeform description.
export function safeExpectation(input:unknown){
 return typeof input==='string'?input.replace(/https?:\/\/\S+|\S+@\S+|\b[A-HJ-NPR-Z0-9]{17}\b|\+?\d[\d\s()-]{7,}\d/gi,'[redacted]').replace(/[\r\n\x00-\x1f]/g,' ').slice(0,100):'';
}
export async function recognizeImage(config:VisionConfig|null,category:Category,expected:string,bytes:Buffer,mime:string,index:number,fetchImpl:typeof fetch=fetch):Promise<Finding>{
 const unavailable:Finding={image:index,subject:'uncertain',issue:'unavailable'};
 if(!config||!Object.values(internalEndpoints).includes(config.endpoint)||config.token.length<32||!Object.hasOwn(categoryRules,category)||!['image/jpeg','image/png','image/webp'].includes(mime)||bytes.length>12*1024*1024)return unavailable;
 try{
  const result=await fetchImpl(config.endpoint,{
   method:'POST',headers:{Authorization:'Bearer '+config.token,'Content-Type':'application/json','Cache-Control':'no-store'},
   redirect:'error',signal:AbortSignal.timeout(25_000),
   body:JSON.stringify({category,expected:safeExpectation(expected),mime,image_base64:bytes.toString('base64')})
  });
  if(!result.ok)return unavailable;
  const value=await result.json();
  if(!value||!subjects.includes(value.subject)||!issues.includes(value.issue)||Object.keys(value).length!==2)return unavailable;
  return {image:index,subject:value.subject,issue:value.issue};
 }catch{return unavailable;}
}
