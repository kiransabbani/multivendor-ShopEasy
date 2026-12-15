const Forecast = require('../models/Forecast');
const Product = require('../models/Product');
const Vendor = require('../models/Vendor');
const { refreshOrderForecast } = require('../services/orderForecastService');
const { emitForecastUpdated } = require('../services/realtime');

exports.runForecast = async (req, res, next) => {
  try {
    const { productId } = req.params;
    const vendor = await Vendor.findOne({ user: req.user.id });
    
    const product = await Product.findOne({ _id: productId, vendor: vendor._id });
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });

    const forecast = await refreshOrderForecast(product, vendor);
    if (!forecast) {
      return res.status(400).json({
        success: false,
        message: 'Not enough order history. Need sales on at least 7 different days to forecast demand.'
      });
    }

    emitForecastUpdated(forecast);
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
