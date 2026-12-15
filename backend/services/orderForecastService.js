const Forecast = require('../models/Forecast');
const Order = require('../models/Order');
const { buildDailyOrderHistory, createOrderBasedForecast } = require('../utils/orderForecast');

const HISTORY_DAYS = 90;

const refreshOrderForecast = async (product, vendor) => {
  const endDate = new Date();
  endDate.setUTCHours(0, 0, 0, 0);
  const startDate = new Date(endDate);
  startDate.setUTCDate(startDate.getUTCDate() - HISTORY_DAYS + 1);

  const orders = await Order.find({
    vendor: vendor._id,
    status: { $nin: ['cancelled', 'returned'] },
    createdAt: { $gte: startDate },
    'items.product': product._id
  }).select('createdAt items').lean();

  const historicalSales = buildDailyOrderHistory(orders, product._id, startDate, endDate);
  let forecastData;
  try {
    forecastData = createOrderBasedForecast(historicalSales);
  } catch (error) {
    if (error.statusCode === 400) return null;
    throw error;
  }

  return Forecast.findOneAndUpdate(
    { product: product._id, vendor: vendor._id },
    {
      $set: {
        vendor: vendor._id,
        forecastDate: new Date(),
        ...forecastData
      },
      $unset: { accuracy: 1 }
    },
    { new: true, upsert: true, runValidators: true }
  );
};

module.exports = { refreshOrderForecast };
