const test = require('node:test');
const assert = require('node:assert/strict');
const Product = require('../models/Product');
const { getDiscountedPrice } = require('../utils/productPricing');

test('discounted prices apply percentage discounts and round to cents', () => {
  assert.equal(getDiscountedPrice({ price: 4999, discount: 20 }), 3999.2);
  assert.equal(getDiscountedPrice({ price: 10, discount: 0 }), 10);
  assert.equal(getDiscountedPrice({ price: 10, discount: 100 }), 0);
});

test('product discounts are limited to percentages from 0 to 100', () => {
  for (const discount of [-1, 101]) {
    const validationError = new Product({ discount }).validateSync();
    assert.ok(validationError?.errors.discount, `${discount} should be rejected`);
  }

  for (const discount of [0, 100]) {
    const validationError = new Product({ discount }).validateSync();
    assert.equal(validationError?.errors.discount, undefined);
  }
});
