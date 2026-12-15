const Forecast = require('../models/Forecast');
const Product = require('../models/Product');
const Vendor = require('../models/Vendor');
const Order = require('../models/Order');
const { buildDailyOrderHistory, createOrderBasedForecast } = require('../utils/orderForecast');

exports.runForecast = async (req, res, next) => {
  try {
    const { productId } = req.params;
    const vendor = await Vendor.findOne({ user: req.user.id });
    
    const product = await Product.findOne({ _id: productId, vendor: vendor._id });
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });

    const historyDays = 90;
    const endDate = new Date();
    endDate.setUTCHours(0, 0, 0, 0);
    const startDate = new Date(endDate);
    startDate.setUTCDate(startDate.getUTCDate() - historyDays + 1);

    const orders = await Order.find({
      vendor: vendor._id,
      status: { $nin: ['cancelled', 'returned'] },
      createdAt: { $gte: startDate },
      'items.product': product._id
    }).select('createdAt items').lean();

    const historicalSales = buildDailyOrderHistory(orders, product._id, startDate, endDate);
    const forecastData = createOrderBasedForecast(historicalSales);

    const forecast = await Forecast.findOneAndUpdate(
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

    res.status(200).json({ success: true, data: forecast });
  } catch (error) {
    next(error);
  }
};

exports.getForecast = async (req, res, next) => {
  try {
    const { productId } = req.params;
    const vendor = await Vendor.findOne({ user: req.user.id });
    
    const forecast = await Forecast.findOne({
      product: productId,
      vendor: vendor._id,
      algorithm: 'order_moving_average'
    }).sort('-createdAt');
    if (!forecast) return res.status(404).json({ success: false, message: 'Forecast not found' });
    
    res.status(200).json({ success: true, data: forecast });
  } catch (error) {
    next(error);
  }
};

exports.getAllForecasts = async (req, res, next) => {
  try {
    const vendor = await Vendor.findOne({ user: req.user.id });
    const forecasts = await Forecast.find({
      vendor: vendor._id,
      algorithm: 'order_moving_average'
    }).populate('product', 'name stock image').sort('-createdAt');
    
    // Group by product to get latest only
    const latestForecasts = [];
    const productIds = new Set();
    
    for (const f of forecasts) {
      if (!productIds.has(f.product._id.toString())) {
        latestForecasts.push(f);
        productIds.add(f.product._id.toString());
      }
    }
    
    res.status(200).json({ success: true, count: latestForecasts.length, data: latestForecasts });
  } catch (error) {
    next(error);
  }
};
