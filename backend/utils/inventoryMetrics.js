const ANALYSIS_DAYS = 30;

const round = (value) => Math.round(value * 100) / 100;

const calculateInventoryMetrics = (product, orderedUnits) => {
  const hasOrderHistory = orderedUnits > 0;
  if (!hasOrderHistory) {
    return {
      hasOrderHistory: false,
      avgDailyDemand: 0,
      reorderPoint: null,
      recommendedInventory: null,
      stockDays: null,
      status: product.stock === 0 ? 'critical' : 'no_data'
    };
  }

  const avgDailyDemand = orderedUnits / ANALYSIS_DAYS;
  const forecastedMonthlyDemand = avgDailyDemand * ANALYSIS_DAYS;
  const reorderPoint = avgDailyDemand * product.leadTime + product.safetyStock;
  const recommendedInventory = forecastedMonthlyDemand + product.safetyStock;
  const stockDays = product.stock / avgDailyDemand;

  let status;
  if (product.stock > recommendedInventory * 1.2) {
    status = 'overstock';
  } else if (product.stock >= reorderPoint) {
    status = 'sufficient';
  } else if (product.stock >= reorderPoint * 0.5) {
    status = 'low';
  } else {
    status = 'critical';
  }

  return {
    hasOrderHistory: true,
    avgDailyDemand: round(avgDailyDemand),
    reorderPoint: Math.round(reorderPoint),
    recommendedInventory: Math.round(recommendedInventory),
    stockDays: Math.round(stockDays),
    status
  };
};

module.exports = calculateInventoryMetrics;
