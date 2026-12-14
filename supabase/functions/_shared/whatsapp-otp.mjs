// Meta returns COPY_CODE authentication buttons as URL buttons after creation.
export function approvedCopyCodeTemplate(item,name,language){
 if(!item||item.name!==name||item.language!==language||item.status!=='APPROVED'||item.category!=='AUTHENTICATION'||!Array.isArray(item.components))return false;
 return item.components.some(component=>component?.type==='BUTTONS'&&Array.isArray(component.buttons)&&component.buttons.length===1&&component.buttons.some(button=>{
  if(button?.type==='OTP')return button.otp_type==='COPY_CODE';
  if(button?.type!=='URL'||typeof button.url!=='string')return false;
  try{const url=new URL(button.url);return url.protocol==='https:'&&url.hostname==='www.whatsapp.com'&&!url.port&&!url.username&&!url.password&&!url.hash&&url.pathname==='/otp/code/'&&url.searchParams.get('otp_type')==='COPY_CODE'&&['{{1}}','otp{{1}}'].includes(url.searchParams.get('code'))&&[...url.searchParams.keys()].length===2;}catch{return false;}
 }));
}
export function copyCodeComponents(otp){
 if(typeof otp!=='string'||!/^\d{6}$/.test(otp))throw new Error('invalid_otp_format');
 return [{type:'body',parameters:[{type:'text',text:otp}]},{type:'button',sub_type:'url',index:'0',parameters:[{type:'text',text:otp}]}];
}
