const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const rental = fs.readFileSync(path.join(root, 'src/components/RentalReservations.tsx'), 'utf8');

test('Rent a Car uses the existing daily booking flow without a new duration calculator', () => {
  assert.equal(fs.existsSync(path.join(root, 'src/lib/rental-pricing.ts')), false);
  assert.doesNotMatch(rental, /calculateRentalPrice|rental-pricing|previewTotal|durationEstimate/);
  assert.match(rental, /daily_price:\s*number/);
  assert.match(rental, /deposit:\s*number\s*\|\s*null/);
  assert.match(rental, /austa_rental_create_booking/);
  assert.match(rental, /austa_rental_booking_action/);
  assert.match(rental, /austa_rental_get_or_create_inspection/);
  assert.match(rental, /austa_rental_signoff/);
  assert.match(rental, /austa_rental_register_evidence/);
  assert.match(rental, /rental-evidence/);
  assert.match(rental, /daily_price.*total_price.*deposit_amount/);
  assert.match(rental, /mileage_km/);
  assert.match(rental, /fuel_level_percent/);
  assert.match(rental, /before|pickup/);
  assert.match(rental, /after|return/);
});
