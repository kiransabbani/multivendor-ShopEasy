const test = require('node:test');
const assert = require('node:assert/strict');
const calculateInventoryMetrics = require('../utils/inventoryMetrics');

test('inventory demand is calculated from units ordered in the last 30 days', () => {
  const metrics = calculateInventoryMetrics({
    stock: 12,
    safetyStock: 5,
    leadTime: 7
  }, 60);

  assert.deepEqual(metrics, {
    hasOrderHistory: true,
    avgDailyDemand: 2,
    reorderPoint: 19,
    recommendedInventory: 65,
    stockDays: 6,
    status: 'low'
  });
});

test('inventory without recent customer orders has no demand prediction', () => {
  const metrics = calculateInventoryMetrics({
    stock: 60,
    safetyStock: 20,
    leadTime: 7
  }, 0);

  assert.deepEqual(metrics, {
    hasOrderHistory: false,
    avgDailyDemand: 0,
    reorderPoint: null,
    recommendedInventory: null,
    stockDays: null,
    status: 'no_data'
  });
});

test('zero stock remains critical even without recent customer orders', () => {
  const metrics = calculateInventoryMetrics({
    stock: 0,
    safetyStock: 20,
    leadTime: 7
  }, 0);

  assert.equal(metrics.status, 'critical');
  assert.equal(metrics.stockDays, null);
});
