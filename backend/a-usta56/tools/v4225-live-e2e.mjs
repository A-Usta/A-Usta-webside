import { readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const REF = 'xnhxneziasqthkhhntkv';
const SUPABASE_URL = `https://${REF}.supabase.co`;
const API_URL = 'https://austa-v40-m7-test-api.onrender.com';
const ACTORS = ['customer', 'mechanic', 'renter', 'rental_owner'];
const PHOTO_NAMES = ['problem.jpg','problem-2.jpg','problem-3.jpg','before.jpg','after.jpg','front.jpg','rear.jpg','left.jpg','right.jpg','interior.jpg','return-front.jpg','return-rear.jpg','return-left.jpg','return-right.jpg','return-interior.jpg'];
const results = [];
const artifacts = {};
let stage = 'preflight';

function check(condition, label, extra = {}) {
  results.push({ name: label, status: condition ? 'PASS' : 'FAIL', ...extra });
  if (!condition) throw new Error(`E2E assertion failed: ${label}`);
}
function blocked(message) { results.push({ name: 'live-e2e', status: 'BLOCKED', reason: message }); }
function validateEnv() {
  if (process.env.AUSTA_TEST_SUPABASE_URL !== SUPABASE_URL || !process.env.AUSTA_TEST_ANON_KEY || !process.env.AUSTA_TEST_CREDENTIAL_ROOT || !process.env.AUSTA_TEST_REPORT_DIR) {
    throw new Error('Allowlisted TEST URL, anon key, private actor directory and report directory are required.');
  }
  if (process.env.AUSTA_TEST_API_URL !== API_URL) throw new Error('Only the allowlisted TEST Render API origin is accepted.');
  const pieces = process.env.AUSTA_TEST_ANON_KEY.split('.');
  let claims;
  try { claims = JSON.parse(Buffer.from(pieces[1], 'base64url').toString('utf8')); } catch { throw new Error('TEST anon token is not a valid JWT.'); }
  if (pieces.length !== 3 || claims.iss !== 'supabase' || claims.ref !== REF || claims.role !== 'anon' || claims.exp <= Date.now()/1000) throw new Error('Anon JWT claims do not match the allowlisted TEST project.');
  if (process.env.AUSTA_TEST_SUPABASE_SERVICE_ROLE_KEY) throw new Error('Service-role key is forbidden in the live E2E process.');
  const first = Number(process.env.AUSTA_TEST_E2E_QUOTE_ONE);
  const second = Number(process.env.AUSTA_TEST_E2E_QUOTE_TWO);
  if (!Number.isFinite(first) || !Number.isFinite(second) || first <= 0 || second <= 0 || first === second) throw new Error('Two distinct, positive provider TEST quotes must be supplied explicitly; no price is invented by A-USTA.');
  return { first, second };
}
function clientFor() {
  return createClient(SUPABASE_URL, process.env.AUSTA_TEST_ANON_KEY, { auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false } });
}
async function http(actor, method, route, body, expected = [200,201]) {
  const response = await fetch(`${API_URL}${route}`, {
    method,
    headers: { apikey: process.env.AUSTA_TEST_ANON_KEY, Authorization: `Bearer ${actor.token}`, ...(body === undefined ? {} : { 'content-type':'application/json' }) },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(45000),
  });
  const text = await response.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = null; }
  if (!expected.includes(response.status)) {
    const safeMessage = typeof data?.message === 'string' ? data.message : `HTTP ${response.status}`;
    throw new Error(`${method} ${route} failed (${response.status}): ${safeMessage}`);
  }
  return data;
}
async function upload(client, bucket, storagePath, bytes, type) {
  const { error } = await client.storage.from(bucket).upload(storagePath, bytes, { contentType:type, upsert:false });
  if (error) throw new Error(`TEST Storage upload failed for ${bucket} (${error.statusCode || 'error'}).`);
}
async function rentalImage(client, bookingId, inspectionId, actorId, label, bytes, type, runId, description='') {
  const ext = type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg';
  const storagePath = `${bookingId}/${inspectionId}/${actorId}/${runId}-${label}.${ext}`;
  await upload(client, 'rental-evidence', storagePath, bytes, type);
  const { data, error } = await client.rpc('austa_rental_register_evidence', {
    p_booking_id:bookingId, p_inspection_id:inspectionId, p_storage_path:storagePath, p_view_label:label, p_description:description,
  });
  if (error || !data) throw new Error(`Rental evidence DB registration failed (${error?.code || 'no row'}).`);
  return storagePath;
}
async function serviceImage(actor, orderId, assignmentId, stageName, photo) {
  const form = new FormData();
  form.append('file', new Blob([photo.bytes], { type:photo.type }), path.basename(photo.name));
  const data = await http(actor, 'POST', `/service-order-assignments/${encodeURIComponent(assignmentId)}/evidence/${stageName}`, undefined, [201]);
  return data;
}
async function run() {
  const report = { version:1, project_ref:REF, mode:'authenticated TEST operational E2E; created rows and media are retained', generated_at:new Date().toISOString(), actors:[], checks:results, artifacts };
  try {
    const quotes = validateEnv();
    const credentialRoot = process.env.AUSTA_TEST_CREDENTIAL_ROOT;
    const directory = path.join(credentialRoot, `austa-v4222-${REF}`);
    const manifestPath = process.env.AUSTA_TEST_LIVE_ACTOR_FILE;
    if (!manifestPath || !path.resolve(manifestPath).startsWith(`${path.resolve(directory)}${path.sep}`)) throw new Error('Private TEST actor manifest must be inside the protected local credential directory.');
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
    if (manifest.project_ref !== REF || !Array.isArray(manifest.users) || ACTORS.some(name => !manifest.users.some(x => x.actor === name && x.email && x.password))) throw new Error('Private four-actor TEST manifest is incomplete or belongs to another project.');
    const mode = (await stat(manifestPath)).mode & 0o077;
    if (process.platform !== 'win32' && mode) throw new Error('TEST actor credentials file must be owner-only (0600).');
    const photoDir = process.env.AUSTA_TEST_E2E_PHOTO_DIR;
    if (!photoDir) throw new Error('Provide an owner-approved local folder containing all 15 named TEST photos; no synthetic photo is created.');
    const photos = {};
    for (const name of PHOTO_NAMES) {
      const bytes = await readFile(path.join(photoDir,name));
      const type = name.endsWith('.png') ? 'image/png' : name.endsWith('.webp') ? 'image/webp' : 'image/jpeg';
      if (!bytes.length || bytes.length > 10 * 1024 * 1024) throw new Error(`Photo ${name} is empty or exceeds the 10 MiB upload limit.`);
      const validSignature = type==='image/jpeg' ? bytes[0]===0xff && bytes[1]===0xd8 && bytes[2]===0xff
        : type==='image/png' ? bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))
        : bytes.subarray(0,4).toString('ascii')==='RIFF' && bytes.subarray(8,12).toString('ascii')==='WEBP';
      if(!validSignature) throw new Error(`Photo ${name} does not match its declared image type.`);
      photos[name] = { name, bytes, type };
    }
    const actors = {};
    for (const name of ACTORS) {
      const entry = manifest.users.find(x => x.actor === name);
      const client = clientFor();
      const { data, error } = await client.auth.signInWithPassword({ email:entry.email, password:entry.password });
      if (error || !data?.user?.id || (entry.id && data.user.id !== entry.id) || !data.session?.access_token) throw new Error(`TEST ${name} credentials failed identity confirmation.`);
      actors[name] = { id:data.user.id, token:data.session.access_token, client };
      signedActors[name] = actors[name];
      const profile = await client.from('profiles').select('id,role,is_active').eq('id',actors[name].id).maybeSingle();
      if (profile.error || !profile.data || profile.data.id !== actors[name].id || profile.data.is_active !== true) throw new Error(`TEST ${name} does not have an active RLS-visible application profile.`);
      const expectedRole = name === 'mechanic' ? 'mechanic' : (name === 'customer' || name === 'renter' ? 'customer' : null);
      if (expectedRole && profile.data.role !== expectedRole) throw new Error(`TEST ${name} must use an active ${expectedRole} application profile.`);
      results.push({ name:`auth+profile:${name}`, status:'PASS', role:profile.data.role });
      report.actors.push({ actor:name, role:profile.data.role });
    }
    if (new Set(ACTORS.map(name => actors[name].id)).size !== ACTORS.length) throw new Error('Customer, mechanic, renter and owner must be four separate TEST identities.');

    const providerListing = await actors.mechanic.client.from('service_provider_listings').select('id,owner_id,seller_profile_id,status,provider_type').eq('owner_id',actors.mechanic.id).eq('status','active').eq('provider_type','usta').limit(1).maybeSingle();
    const seller = providerListing.data?.seller_profile_id ? await actors.mechanic.client.from('seller_profiles').select('id,owner_id,business_type,status,verification_status').eq('id',providerListing.data.seller_profile_id).eq('owner_id',actors.mechanic.id).maybeSingle() : { data:null, error:null };
    if (providerListing.error || !providerListing.data || seller.error || seller.data?.business_type !== 'usta' || seller.data.status !== 'active' || seller.data.verification_status !== 'verified') throw new Error('Mechanic TEST actor must own an active Usta listing with a currently verified seller profile (the public eligibility source of truth).');
    let listingId = process.env.AUSTA_TEST_RENTAL_LISTING_ID?.trim();
    let listingQuery = actors.renter.client.from('rental_listings').select('listing_id,owner_id,status,daily_price,brand,model').eq('owner_id',actors.rental_owner.id).eq('status','active').gt('daily_price',0);
    if (listingId) listingQuery = listingQuery.eq('listing_id',listingId);
    const listing = await listingQuery.limit(2).maybeSingle();
    if (!listingId && listing.data) listingId = listing.data.listing_id;
    if (!listingId || listing.error || !listing.data || listing.data.owner_id !== actors.rental_owner.id || listing.data.status !== 'active' || Number(listing.data.daily_price) <= 0) throw new Error('An existing active, priced TEST rental listing owned by the approved rental-owner actor is required.');
    let vehicleId = process.env.AUSTA_TEST_SERVICE_VEHICLE_ID?.trim();
    let vehicle = vehicleId ? await actors.customer.client.from('vehicles').select('id,user_id,mileage,make,model').eq('id',vehicleId).eq('user_id',actors.customer.id).maybeSingle() : { data:null, error:null };
    if (!vehicleId) {
      const make = process.env.AUSTA_TEST_VEHICLE_MAKE?.trim();
      const model = process.env.AUSTA_TEST_VEHICLE_MODEL?.trim();
      const year = Number(process.env.AUSTA_TEST_VEHICLE_YEAR);
      const fuel = process.env.AUSTA_TEST_VEHICLE_FUEL?.trim();
      const mileage = Number(process.env.AUSTA_TEST_VEHICLE_MILEAGE);
      if (!make || !model || !Number.isInteger(year) || year < 1950 || year > new Date().getUTCFullYear()+1 || !fuel || !Number.isInteger(mileage) || mileage < 0) throw new Error('To prepare a customer-owned TEST vehicle, provide its actual make, model, year, fuel type and mileage; VIN and plate are not requested.');
      const marker = 'A-USTA V4.22.5 TEST E2E vehicle';
      const existing = await actors.customer.client.from('vehicles').select('id,user_id,mileage,make,model').eq('user_id',actors.customer.id).eq('notes',marker).maybeSingle();
      if (existing.error) throw new Error(`Customer-owned TEST vehicle lookup failed (${existing.error.code || 'RLS/read error'}).`);
      if (existing.data) { vehicle = existing; vehicleId = existing.data.id; }
      else {
        const createdVehicle = await actors.customer.client.from('vehicles').insert({ user_id:actors.customer.id, make, model, year, fuel_type:fuel, mileage, notes:marker, is_active:true }).select('id,user_id,mileage,make,model').single();
        if (createdVehicle.error || !createdVehicle.data || createdVehicle.data.user_id !== actors.customer.id) throw new Error(`Customer-owned TEST vehicle could not be saved (${createdVehicle.error?.code || 'no row'}).`);
        vehicle = createdVehicle; vehicleId = createdVehicle.data.id;
        artifacts.customer_test_vehicle_created = true;
      }
    }
    if (!vehicleId || vehicle.error || !vehicle.data || vehicle.data.user_id !== actors.customer.id) throw new Error('The selected vehicle must be visible through RLS and owned by the customer TEST account.');
    check(true, 'role-and-fixture-preflight', { verified_usta_listing:true, owner_vehicle:true, owner_rental_listing:true });
    const runId = randomUUID();
    artifacts.run_id = runId;

    stage = 'service-order';
    const problemFiles=[];
    for(const filename of ['problem.jpg','problem-2.jpg','problem-3.jpg']){
      const problemPath=`${actors.customer.id}/v4225-${runId}/problem/${runId}-${filename}`;
      await upload(actors.customer.client,'service-evidence',problemPath,photos[filename].bytes,photos[filename].type);
      problemFiles.push({bucket:'service-evidence',path:problemPath,category:'problem',content_type:photos[filename].type,uploaded_at:new Date().toISOString()});
    }
    const created = await http(actors.customer, 'POST', '/service-orders', {
      client_order_id:`v4225-${runId}`, form_version:'V4.22.5-live-e2e', vehicle_id:vehicleId,
      service_category:'mechanic_service', service_description:'V4.22.5 TEST E2E — mühərrik diaqnostikası',
      urgency:'normal', service_mode:'mobile', payment_method:'cash', address:'TEST ünvanı, Bakı', region:'Bakı', district:'TEST',
      latitude:40.4093, longitude:49.8671, estimated_price_min:null, estimated_price_max:null, price_status:'unknown',
      customer_note:`Davamlı TEST E2E qeydi ${runId}`,
      answers:[{question:'Xidmət növü',value:'Mühərrik diaqnostikası'}],
      evidence_files:problemFiles,
    });
    const order = created?.order;
    if (!order?.id || order.customer_id !== actors.customer.id || order.price_status !== 'unknown' || order.estimated_price_min != null || order.estimated_price_max != null) throw new Error('TEST service order was not saved with the required “Hesablanmayıb” estimate state.');
    artifacts.service_order_id = order.id;
    results.push({ name:'service-order-created-three-problem-photos-no-invented-estimate', status:'PASS', problem_photos:problemFiles.length });

    stage = 'service-assignment';
    const assigned = await http(actors.customer, 'POST', `/service-orders/${order.id}/assignments`, { provider_id:actors.mechanic.id, provider_type:'mechanic' }, [201]);
    const assignment = assigned?.assignment;
    if (!assignment?.id) throw new Error('TEST provider assignment was not created.');
    artifacts.service_assignment_id = assignment.id;
    await http(actors.mechanic, 'PATCH', `/service-order-assignments/${assignment.id}/accept`, {});
    results.push({ name:'service-assignment-provider-accept', status:'PASS' });

    stage = 'service-pricing';
    await http(actors.mechanic, 'PATCH', `/service-order-assignments/${assignment.id}/price-offer`, { proposed_price:quotes.first });
    let rejected = await http(actors.customer, 'PATCH', `/service-orders/${order.id}/price/reject`, {});
    if (rejected?.price?.price_status !== 'rejected') throw new Error('Customer rejection was not persisted.');
    await http(actors.mechanic, 'PATCH', `/service-order-assignments/${assignment.id}/price-offer`, { proposed_price:quotes.second });
    const approved = await http(actors.customer, 'PATCH', `/service-orders/${order.id}/price/approve`, {});
    if (approved?.price?.price_status !== 'confirmed' || Number(approved.price.final_price) !== quotes.second) throw new Error('Customer approval of the second provider quote was not persisted.');
    results.push({ name:'provider-offer-customer-reject-reoffer-approve', status:'PASS' });

    stage = 'service-work';
    const premature = await http(actors.mechanic, 'PATCH', `/service-order-assignments/${assignment.id}/start`, {}).then(()=>false).catch(e=>/failed \(409\)/.test(e.message));
    check(premature, 'start-blocked-without-before-evidence');
    const before = await uploadEvidence(actors.mechanic, assignment.id, 'before', photos['before.jpg']);
    if (before?.order?.status !== 'accepted') throw new Error('BEFORE evidence did not persist against the accepted order.');
    const started = await http(actors.mechanic, 'PATCH', `/service-order-assignments/${assignment.id}/start`, {});
    if (started?.order?.status !== 'in_progress') throw new Error('Service did not start after confirmed price and BEFORE evidence.');
    const work = await http(actors.mechanic, 'PATCH', `/service-order-assignments/${assignment.id}/work-report`, { parts_replaced:['Mühərrik yağı filtri'], work_performed:'TEST E2E: mühərrik diaqnostikası və servis hesabatı.' });
    if (work?.work_report?.assignment_id !== assignment.id) throw new Error('Work report was not persisted.');
    await uploadEvidence(actors.mechanic, assignment.id, 'after', photos['after.jpg']);
    const completed = await http(actors.mechanic, 'PATCH', `/service-order-assignments/${assignment.id}/complete`, {});
    if (completed?.order?.status !== 'completed') throw new Error('Service order did not complete.');
    const history = await actors.customer.client.from('vehicle_service_records').select('id,vehicle_id,work_performed,parts_replaced,cost_amount,source_service_order_id').eq('source_service_order_id',order.id).maybeSingle();
    if (history.error || !history.data || history.data.vehicle_id !== vehicleId) throw new Error('Completed service was not visible in the customer vehicle service history.');
    const customerRead = await actors.customer.client.from('service_orders').select('id,status,price_status,proposed_price,final_price,work_report,evidence_files').eq('id',order.id).single();
    const providerRead = await http(actors.mechanic, 'GET', '/service-order-assignments');
    const providerAssignment = (providerRead?.assignments||[]).find(row=>row.id===assignment.id);
    const customerPhotos=customerRead.data?.evidence_files||[];
    const providerPhotos=providerAssignment?.order?.evidence_files||[];
    if (customerRead.error || customerRead.data?.status !== 'completed' || customerRead.data?.price_status!=='final' || Number(customerRead.data?.final_price)!==quotes.second || customerRead.data?.work_report?.assignment_id!==assignment.id || customerPhotos.filter(x=>x.category==='problem').length!==3 || customerPhotos.filter(x=>x.category==='before').length!==1 || customerPhotos.filter(x=>x.category==='after').length!==1 || !providerAssignment || providerAssignment.order?.status !== 'completed' || (providerPhotos||[]).filter(x=>x.category==='before').length!==1 || (providerPhotos||[]).filter(x=>x.category==='after').length!==1) throw new Error('Customer/provider views did not converge on the completed service record, prices, work report, and evidence.');
    results.push({ name:'service-before-after-work-report-history-and-two-party-readback', status:'PASS' });

    stage = 'rental';
    const pickup = new Date(Date.now()+5*86400000); pickup.setUTCMinutes(0,0,0);
    const returnedAt = new Date(pickup.getTime()+86400000);
    const bookingResult = await actors.renter.client.rpc('austa_rental_create_booking', {
      p_listing_id:listingId,p_pickup_at:pickup.toISOString(),p_return_at:returnedAt.toISOString(),
      p_pickup_address:'TEST götürülmə ünvanı, Bakı',p_return_address:'TEST qaytarılma ünvanı, Bakı',p_customer_note:`V4.22.5 E2E ${runId}`,
    });
    if (bookingResult.error || !bookingResult.data?.id || bookingResult.data.customer_id!==actors.renter.id || bookingResult.data.owner_id!==actors.rental_owner.id) throw new Error(`TEST rental booking failed (${bookingResult.error?.code||'no row'}).`);
    const bookingId = bookingResult.data.id; artifacts.rental_booking_id=bookingId;
    const confirmed = await actors.rental_owner.client.rpc('austa_rental_booking_action',{p_booking_id:bookingId,p_action:'confirm',p_owner_note:'TEST owner confirmation'});
    if (confirmed.error || confirmed.data?.status!=='confirmed') throw new Error(`Rental owner confirmation failed (${confirmed.error?.code||'no row'}).`);
    const pickupInspection = await rentalInspection(actors.renter,bookingId,'pickup',124500,75,photos,runId,false);
    const pickupByRenter = await actors.renter.client.rpc('austa_rental_signoff',{p_inspection_id:pickupInspection,p_accepted:true,p_comment:'TEST renter pickup signoff'});
    const pickupByOwner = await actors.rental_owner.client.rpc('austa_rental_signoff',{p_inspection_id:pickupInspection,p_accepted:true,p_comment:'TEST owner pickup signoff'});
    if (pickupByRenter.error || pickupByOwner.error || !(pickupByOwner.data||[])[0]?.both_accepted || (pickupByOwner.data||[])[0]?.booking_status!=='active') throw new Error('Both-party pickup signoff did not activate the booking.');
    const returnInspection = await rentalInspection(actors.rental_owner,bookingId,'return',124730,60,photos,runId,true);
    const returnByOwner = await actors.rental_owner.client.rpc('austa_rental_signoff',{p_inspection_id:returnInspection,p_accepted:true,p_comment:'TEST owner return signoff'});
    const returnByRenter = await actors.renter.client.rpc('austa_rental_signoff',{p_inspection_id:returnInspection,p_accepted:true,p_comment:'TEST renter return signoff'});
    if (returnByOwner.error || returnByRenter.error || !(returnByRenter.data||[])[0]?.both_accepted || (returnByRenter.data||[])[0]?.booking_status!=='completed') throw new Error('Both-party return signoff did not complete the booking.');
    const [renterBooking,ownerBooking,evidence,damages] = await Promise.all([
      actors.renter.client.from('rental_bookings').select('id,status').eq('id',bookingId).single(),
      actors.rental_owner.client.from('rental_bookings').select('id,status').eq('id',bookingId).single(),
      actors.renter.client.from('rental_evidence').select('id,view_label').eq('booking_id',bookingId),
      actors.rental_owner.client.from('rental_damage_reports').select('id,is_new_damage').eq('booking_id',bookingId),
    ]);
    if (renterBooking.error || ownerBooking.error || renterBooking.data?.status!=='completed' || ownerBooking.data?.status!=='completed' || evidence.error || (evidence.data||[]).length!==12 || damages.error || !(damages.data||[]).some(x=>x.is_new_damage) || !(damages.data||[]).some(x=>!x.is_new_damage)) throw new Error('Rental evidence, damage history, or two-party account readback did not match.');
    results.push({ name:'rental-confirm-pickup-return-images-damage-two-sided-signoff-and-history', status:'PASS', evidence_count:12 });
    for(const name of ACTORS){
      await actors[name].client.auth.signOut();
      const saved=manifest.users.find(x=>x.actor===name);
      const login=await actors[name].client.auth.signInWithPassword({email:saved.email,password:saved.password});
      if(login.error||login.data?.user?.id!==actors[name].id)throw new Error(`TEST ${name} could not restore its authenticated session.`);
    }
    const [orderAfterLogin,historyAfterLogin,bookingAfterLogin]=await Promise.all([
      actors.customer.client.from('service_orders').select('id,status').eq('id',order.id).single(),
      actors.customer.client.from('vehicle_service_records').select('id').eq('source_service_order_id',order.id).maybeSingle(),
      actors.renter.client.from('rental_bookings').select('id,status').eq('id',bookingId).single(),
    ]);
    if(orderAfterLogin.error||orderAfterLogin.data?.status!=='completed'||historyAfterLogin.error||!historyAfterLogin.data||bookingAfterLogin.error||bookingAfterLogin.data?.status!=='completed')throw new Error('Server-persisted service or rental history was not visible after fresh sign-in.');
    results.push({ name:'fresh-auth-session-server-persistence', status:'PASS' });
    results.push({ name:'listing-85-media-account-six-services-and-web-mobile-ui-e2e', status:'BLOCKED', reason:'This authenticated runner covers service orders and rental operations only. 85 retained listing fixtures, account role coverage, six service-specific fixtures and real WEB/MOBILE sessions require their approved fixture sets and devices; no synthetic PASS is emitted.' });
    results.push({ name:'isolated-100k-capacity', status:'BLOCKED', reason:'Run the separate local-only PostgreSQL TEMP-table probe with -RunLocalLoadTest on the disposable Windows database; it has not run on this host.' });
  } catch (error) {
    const message = error?.message || 'Unknown TEST E2E failure';
    if (!results.some(result=>result.status==='FAIL')) results.push({ name:`${stage}:operational-e2e`, status:stage==='preflight'?'BLOCKED':'FAIL', reason:message });
    report.failure_stage = stage;
    report.failure = message;
  } finally {
    for (const name of ACTORS) { try { await actorsLogout(name); } catch {} }
    report.checks = results;
    report.generated_at = new Date().toISOString();
    report.totals = Object.fromEntries(['PASS','FAIL','BLOCKED'].map(status=>[status,results.filter(x=>x.status===status).length]));
    await mkdir(process.env.AUSTA_TEST_REPORT_DIR,{recursive:true});
    const output = path.join(process.env.AUSTA_TEST_REPORT_DIR,`v4225-live-e2e-${Date.now()}.json`);
    await writeFile(output,`${JSON.stringify(report,null,2)}\n`,{encoding:'utf8',flag:'wx',mode:0o600});
    console.log(`V4.22.5 TEST report saved: ${output}`);
    console.log(`Results: PASS=${report.totals.PASS}, FAIL=${report.totals.FAIL}, BLOCKED=${report.totals.BLOCKED}. Created TEST rows/media are retained.`);
    if (report.totals.FAIL > 0) process.exitCode=1;
  }
}

let signedActors = {};
async function actorsLogout(name) { const actor=signedActors[name]; if(actor?.client) await actor.client.auth.signOut(); }
async function uploadEvidence(actor, assignmentId, phase, photo) {
  const form = new FormData();
  form.append('file', new Blob([photo.bytes],{type:photo.type}),path.basename(photo.name));
  const response = await fetch(`${API_URL}/service-order-assignments/${encodeURIComponent(assignmentId)}/evidence/${phase}`, {
    method:'POST',headers:{apikey:process.env.AUSTA_TEST_ANON_KEY,Authorization:`Bearer ${actor.token}`},body:form,signal:AbortSignal.timeout(45000),
  });
  const text=await response.text();let data=null;try{data=text?JSON.parse(text):null;}catch{}
  if(response.status!==201) throw new Error(`Service ${phase} evidence upload failed (HTTP ${response.status}).`);
  return data;
}
async function rentalInspection(actor,bookingId,stageName,mileage,fuel,photos,runId,isReturn) {
  const {data,error}=await actor.client.rpc('austa_rental_get_or_create_inspection',{p_booking_id:bookingId,p_stage:stageName,p_mileage_km:mileage,p_fuel_level_percent:fuel,p_notes:`V4.22.5 ${stageName} TEST`});
  if(error||!data?.id)throw new Error(`Rental ${stageName} inspection failed (${error?.code||'no row'}).`);
  const id=data.id;
  const mapping=isReturn?{'front':'return-front.jpg','rear':'return-rear.jpg','left':'return-left.jpg','right':'return-right.jpg','interior':'return-interior.jpg'}:{'front':'front.jpg','rear':'rear.jpg','left':'left.jpg','right':'right.jpg','interior':'interior.jpg'};
  for(const [label,file] of Object.entries(mapping)) await rentalImage(actor.client,bookingId,id,actor.id,label,photos[file].bytes,photos[file].type,runId);
  const damagePhoto=isReturn?'return-front.jpg':'front.jpg';
  await rentalImage(actor.client,bookingId,id,actor.id,'damage',photos[damagePhoto].bytes,photos[damagePhoto].type,runId,isReturn?'TEST newly observed scratch':'TEST documented pre-existing scratch');
  const {error:damageError}=await actor.client.rpc('austa_rental_add_damage',{p_booking_id:bookingId,p_inspection_id:id,p_view_label:'front',p_description:isReturn?'TEST newly observed scratch':'TEST documented pre-existing scratch',p_is_new_damage:isReturn});
  if(damageError)throw new Error(`Rental damage report failed (${damageError.code||'error'}).`);
  return id;
}

run().catch(error=>{ console.error(`V4.22.5 live E2E stopped safely: ${error?.message||'unknown error'}`); process.exitCode=1; });
