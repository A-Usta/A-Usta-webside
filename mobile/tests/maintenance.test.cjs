const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const source = fs.readFileSync(path.join(__dirname, '../src/lib/maintenance.ts'), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const maintenance = { exports: {} };
new Function('exports', compiled)(maintenance.exports);

test('all requested maintenance items are present and vehicle-specific', () => {
  const keys = maintenance.exports.MAINTENANCE_ITEMS.map(item => item.key);
  assert.ok(keys.length >= 60);
  for (const key of ['engine_oil','oil_filter','air_filter','fuel_filter','spark_plugs','timing_belt','timing_chain','accessory_belt','engine_diagnostics','fuel_system','automatic_transmission_oil','manual_transmission_oil','transmission_filter','differential_oil','transfer_case_oil','clutch_system','front_brake_pads','rear_brake_pads','front_brake_discs','rear_brake_discs','brake_fluid','brake_inspection','shock_absorbers','springs','ball_joints','bushings','stabilizers','steering_system','power_steering_fluid','wheel_bearings','tire_replacement','seasonal_tires','wheel_balance','wheel_alignment','tire_pressure','tire_rotation','coolant','radiator','water_pump','thermostat','ac_refrigerant','cabin_filter','ac_inspection','battery_12v','alternator','starter','lighting','electrical_diagnostics','hv_battery_diagnostics','battery_soh','battery_cooling','charging_port','inverter','reducer_oil','hybrid_diagnostics','wipers','inspection','mandatory_insurance','casco_insurance','warranty','lpg_inspection','custom']) assert.ok(keys.includes(key), `missing ${key}`);
  const electric = maintenance.exports.maintenanceItemsForPowertrain('electric').map(item => item.key);
  assert.ok(!electric.includes('engine_oil'));
  assert.ok(electric.includes('hv_battery_diagnostics'));
  const combustion = maintenance.exports.maintenanceItemsForPowertrain('petrol').map(item => item.key);
  assert.ok(combustion.includes('engine_oil'));
  assert.ok(!combustion.includes('hv_battery_diagnostics'));
});

test('manual odometer calculations never invent a current reading', () => {
  assert.equal(maintenance.exports.remainingDistance(125000,124500),500);
  assert.equal(maintenance.exports.remainingDistance(125000,null),null);
  assert.deepEqual(maintenance.exports.nextServiceFromInterval(120000,'2026-12-01',5000,90),{next_service_mileage_km:125000,next_service_date:'2027-03-01'});
  assert.deepEqual(maintenance.exports.nextServiceFromInterval(null,'2026-12-01',5000,null),{next_service_mileage_km:null,next_service_date:null});
});

test('reminder status covers upcoming, due, overdue, and complete states', () => {
  const status=maintenance.exports.reminderStatus;
  assert.equal(status({next_service_mileage_km:125000,notify_km:[1000]},124500,'2026-12-01'),'yaxinlasir');
  assert.equal(status({next_service_mileage_km:125000},125000,'2026-12-01'),'catib');
  assert.equal(status({next_service_mileage_km:125000},125001,'2026-12-01'),'gecikib');
  assert.equal(status({next_service_date:'2026-12-08',notify_days:[7]},null,'2026-12-01'),'yaxinlasir');
  assert.equal(status({next_service_date:'2026-12-01'},null,'2026-12-01'),'catib');
  assert.equal(status({completed_at:'2026-12-01T10:00:00Z'},null,'2026-12-01'),'tamamlanib');
  assert.equal(status({},null,'2026-12-01'),'namelum');
});

test('reminder screen schedules date alerts, saves owner-scoped records, and routes taps safely',()=>{
  const read=file=>fs.readFileSync(path.join(__dirname,'../src',file),'utf8');
  const screen=read('components/MaintenanceRemindersScreen.tsx');
  const layout=read('app/_layout.tsx');
  const account=read('components/AccountScreens.tsx');
  assert.match(screen,/setNotificationChannelAsync\('maintenance'/);
  assert.match(screen,/requestPermissionsAsync\(\)/);
  assert.match(screen,/scheduleNotificationAsync/);
  assert.match(screen,/complete_vehicle_maintenance_reminder/);
  assert.match(screen,/vehicle_maintenance_reminders/);
  assert.match(screen,/target_path:`\/maintenance\?vehicle_id=\$\{vehicle\.id\}&reminder_id=\$\{r\.id\}`/);
  assert.match(layout,/target_path/);
  assert.match(layout,/pathname: '\/maintenance'/);
  assert.match(account,/clearMaintenanceNotifications\(\);await unregisterPushDevice/);
  assert.doesNotMatch(account,/mileage_km:String\(vehicle\.mileage\|\|0\)/);
});

test('device-local dotted and slash dates normalize without accepting impossible dates', () => {
  const {normalizeServiceDate,nextServiceFromInterval}=maintenance.exports;
  for(const date of ['2027.01.06','06.01.2027','2027-01-06','2027/1/6'])assert.equal(normalizeServiceDate(date),'2027-01-06');
  for(const date of ['2027.02.29','2027-04-31','2027.01-06','not a date',''])assert.equal(normalizeServiceDate(date),null);
  assert.equal(normalizeServiceDate('29.02.2028'),'2028-02-29');
  assert.equal(nextServiceFromInterval(null,'2026.12.06',null,5).next_service_date,'2026-12-11');
  assert.equal(nextServiceFromInterval(null,'invalid',null,5).next_service_date,null);
});
test('both native forms normalize dates and render save errors inside modal',()=>{
 const record=fs.readFileSync(path.join(__dirname,'../src/components/AccountScreens.tsx'),'utf8');
 const reminder=fs.readFileSync(path.join(__dirname,'../src/components/MaintenanceRemindersScreen.tsx'),'utf8');
 assert.match(record,/serviceDate=normalizeServiceDate/);
 assert.match(reminder,/explicitDue=normalizeServiceDate/);
 assert.match(reminder,/formError&&<Text accessibilityRole="alert"/);
 assert.match(reminder,/insert\(\{\.\.\.payload,vehicle_id:vehicle.id\}\)/);
 assert.doesNotMatch(reminder,/const payload=\{vehicle_id:/);
});

test('native secure storage keys use supported symbols, not colon separators',()=>{
 const record=fs.readFileSync(path.join(__dirname,'../src/components/AccountScreens.tsx'),'utf8');
 const reminder=fs.readFileSync(path.join(__dirname,'../src/components/MaintenanceRemindersScreen.tsx'),'utf8');
 assert.doesNotMatch(record,/austa:vehicle-record-request/);
 assert.doesNotMatch(reminder,/austa:maintenance:/);
 assert.match(record,/austa\.vehicle-record-request\.v1\./);
 assert.match(reminder,/austa\.maintenance\.scheduled\./);
});
