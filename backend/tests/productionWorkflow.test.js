const test = require('node:test');
const assert = require('node:assert/strict');
const { isValidProductionTransition } = require('../utils/productionWorkflow');

test('production plans only move from pending or accepted to started, then completed', () => {
  assert.equal(isValidProductionTransition('pending', 'started'), true);
  assert.equal(isValidProductionTransition('accepted', 'started'), true);
  assert.equal(isValidProductionTransition('started', 'completed'), true);
  assert.equal(isValidProductionTransition('pending', 'completed'), false);
  assert.equal(isValidProductionTransition('completed', 'started'), false);
});
