const test = require('node:test');
const assert = require('node:assert/strict');
const { estimateRentalDailyTotal } = require('../src/lib/rental-pricing.ts');

test('daily rental estimate mirrors server ceiling-day calculation using real listing price', () => {
  assert.deepEqual(
    estimateRentalDailyTotal(25.5, '2026-12-10T10:00:00Z', '2026-12-11T10:00:00Z'),
    { days: 1, total_minor: 2550, currency: 'AZN' },
  );
  assert.deepEqual(
    estimateRentalDailyTotal(25.5, '2026-12-10T10:00:00Z', '2026-12-11T10:00:01Z', 'USD'),
    { days: 2, total_minor: 5100, currency: 'USD' },
  );
});

test('daily rental preview omits prices when rate or duration is not valid', () => {
  assert.equal(estimateRentalDailyTotal(0, '2026-12-10T10:00:00Z', '2026-12-11T10:00:00Z'), null);
  assert.equal(estimateRentalDailyTotal(25, 'invalid', '2026-12-11T10:00:00Z'), null);
  assert.equal(estimateRentalDailyTotal(25, '2026-12-11T10:00:00Z', '2026-12-10T10:00:00Z'), null);
});
