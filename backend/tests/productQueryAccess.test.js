const test = require('node:test');
const assert = require('node:assert/strict');
const { canVendorAccessQuery } = require('../controllers/productQueryController');

const queryForVendor = (status, userId = 'vendor-user') => ({
  vendor: {
    status,
    user: { _id: userId }
  }
});

test('approved and active vendors can access their product queries', () => {
  assert.equal(canVendorAccessQuery(queryForVendor('approved'), 'vendor-user'), true);
  assert.equal(canVendorAccessQuery(queryForVendor('active'), 'vendor-user'), true);
});

test('inactive or different vendors cannot access product queries', () => {
  assert.equal(canVendorAccessQuery(queryForVendor('suspended'), 'vendor-user'), false);
  assert.equal(canVendorAccessQuery(queryForVendor('pending'), 'vendor-user'), false);
  assert.equal(canVendorAccessQuery(queryForVendor('active'), 'another-user'), false);
});
