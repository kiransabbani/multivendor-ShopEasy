const test = require('node:test');
const assert = require('node:assert/strict');
const Order = require('../models/Order');

const getPhoneValidationError = (phone) => {
  const validationError = new Order({ shippingAddress: { phone } }).validateSync();
  return validationError?.errors['shippingAddress.phone'];
};

test('shipping phone numbers require exactly ten digits', () => {
  assert.equal(getPhoneValidationError('9876543210'), undefined);

  for (const phone of ['123456789', '12345678901', '+1 234567890', '123-456-7890', '']) {
    assert.ok(getPhoneValidationError(phone), `${phone} should be rejected`);
  }
});
