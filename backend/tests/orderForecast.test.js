const test = require('node:test');
const assert = require('node:assert/strict');
const { buildDailyOrderHistory, createOrderBasedForecast } = require('../utils/orderForecast');

test('daily order history aggregates product quantities and fills zero-sale days', () => {
  const history = buildDailyOrderHistory([
    {
      createdAt: new Date('2026-01-01T10:00:00.000Z'),
      items: [
        { product: 'product-1', quantity: 2 },
        { product: 'product-2', quantity: 4 }
      ]
    },
    {
      createdAt: new Date('2026-01-01T18:00:00.000Z'),
      items: [{ product: 'product-1', quantity: 3 }]
    }
  ], 'product-1', new Date('2026-01-01T00:00:00.000Z'), new Date('2026-01-03T00:00:00.000Z'));

  assert.deepEqual(history, [
    { date: '2026-01-01', quantity: 5 },
    { date: '2026-01-02', quantity: 0 },
    { date: '2026-01-03', quantity: 0 }
  ]);
});

test('order-based forecasts use recent daily sales and require real order history', () => {
  const history = Array.from({ length: 60 }, (_, index) => ({
    date: new Date(Date.UTC(2026, 0, 1 + index)).toISOString().slice(0, 10),
    quantity: index >= 30 ? 2 : 1
  }));
  const forecast = createOrderBasedForecast(history, 30);

  assert.equal(forecast.algorithm, 'order_moving_average');
  assert.equal(forecast.monthlyForecast, 60);
  assert.equal(forecast.avgDailyDemand, 2);
  assert.equal(forecast.trend, 'up');
  assert.equal(forecast.orderDays, 60);
  assert.equal(forecast.dailyForecasts.length, 30);

  assert.throws(
    () => createOrderBasedForecast(history.map((day, index) => ({ ...day, quantity: index < 6 ? 1 : 0 }))),
    { statusCode: 400, message: /at least 7 different days/ }
  );
});
