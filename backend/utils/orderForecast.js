const buildDailyOrderHistory = (orders, productId, startDate, endDate) => {
  const salesByDate = new Map();
  const cursor = new Date(startDate);
  const lastDate = new Date(endDate);

  while (cursor <= lastDate) {
    const date = cursor.toISOString().slice(0, 10);
    salesByDate.set(date, 0);
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  for (const order of orders) {
    const date = new Date(order.createdAt).toISOString().slice(0, 10);
    if (!salesByDate.has(date)) continue;

    for (const item of order.items || []) {
      if (String(item.product) === String(productId)) {
        salesByDate.set(date, salesByDate.get(date) + Number(item.quantity || 0));
      }
    }
  }

  return Array.from(salesByDate, ([date, quantity]) => ({ date, quantity }));
};

const createOrderBasedForecast = (historicalSales, horizonDays = 30) => {
  const orderDays = historicalSales.filter(day => day.quantity > 0).length;
  if (orderDays < 7) {
    const error = new Error('Not enough order history. Need sales on at least 7 different days to forecast demand.');
    error.statusCode = 400;
    throw error;
  }

  const recentSales = historicalSales.slice(-30);
  const previousSales = historicalSales.slice(-60, -30);
  const recentAverage = recentSales.reduce((total, day) => total + day.quantity, 0) / recentSales.length;
  const previousAverage = previousSales.length
    ? previousSales.reduce((total, day) => total + day.quantity, 0) / previousSales.length
    : 0;
  const trendChangePercent = previousAverage > 0
    ? Math.round(((recentAverage - previousAverage) / previousAverage) * 10000) / 100
    : null;
  const trend = trendChangePercent === null
    ? (recentAverage > 0 ? 'up' : 'stable')
    : trendChangePercent > 5
      ? 'up'
      : trendChangePercent < -5
        ? 'down'
        : 'stable';
  const dailyDemand = Math.round(recentAverage * 100) / 100;
  const lastDate = new Date(`${historicalSales[historicalSales.length - 1].date}T00:00:00.000Z`);
  const dailyForecasts = Array.from({ length: horizonDays }, (_, index) => {
    const date = new Date(lastDate);
    date.setUTCDate(date.getUTCDate() + index + 1);
    return {
      date,
      predicted: dailyDemand
    };
  });
  const monthlyForecast = Math.round(dailyDemand * horizonDays);

  return {
    historicalSales: historicalSales.map(day => ({
      date: new Date(`${day.date}T00:00:00.000Z`),
      quantity: day.quantity
    })),
    historyDays: historicalSales.length,
    orderDays,
    historicalUnits: historicalSales.reduce((total, day) => total + day.quantity, 0),
    dailyForecasts,
    weeklyForecast: Math.round(dailyDemand * 7),
    monthlyForecast,
    avgDailyDemand: dailyDemand,
    trend,
    trendChangePercent,
    algorithm: 'order_moving_average'
  };
};

module.exports = { buildDailyOrderHistory, createOrderBasedForecast };
