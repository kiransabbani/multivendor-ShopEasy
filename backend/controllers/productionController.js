const Production = require('../models/Production');
const Product = require('../models/Product');
const Vendor = require('../models/Vendor');
const Forecast = require('../models/Forecast');
const { emitInventoryUpdated, emitProductionUpdated } = require('../services/realtime');
const { refreshOrderForecast } = require('../services/orderForecastService');
const { isValidProductionTransition } = require('../utils/productionWorkflow');

exports.getProductionRecommendations = async (req, res, next) => {
  try {
    const vendor = await Vendor.findOne({ user: req.user.id });
    const products = await Product.find({ vendor: vendor._id });
    
    const recommendations = [];

    for (const product of products) {
      const forecast = await refreshOrderForecast(product, vendor) || await Forecast.findOne({
        product: product._id,
        vendor: vendor._id,
        algorithm: 'order_moving_average'
      }).sort('-createdAt');
      
      let forecastedDemand = 0;
      
      if (forecast) {
        forecastedDemand = forecast.monthlyForecast;
      }

      const requiredProduction = Math.max(0, Math.ceil(forecastedDemand + product.safetyStock - product.stock));
      const recommendedProduction = Math.max(0, requiredProduction);
      
      const demandGrowth = forecast?.trendChangePercent ?? 0;
      
      let hikeLabel = 'no_increase';
      if (demandGrowth >= 50) hikeLabel = 'critical';
      else if (demandGrowth >= 25) hikeLabel = 'high';
      else if (demandGrowth >= 10) hikeLabel = 'moderate';
      
      let reason = 'Demand is stable.';
      if (hikeLabel === 'critical') reason = `Critical demand increase of ${Math.round(demandGrowth)}% detected. Immediate production hike required.`;
      else if (hikeLabel === 'high') reason = `High demand increase of ${Math.round(demandGrowth)}% detected. Recommend increasing production.`;
      else if (hikeLabel === 'moderate') reason = `Moderate demand increase of ${Math.round(demandGrowth)}% detected.`;

      let production = await Production.findOne({
        product: product._id,
        vendor: vendor._id,
        status: { $in: ['pending', 'accepted', 'started', 'IN_PROGRESS'] }
      });
      
      if (!production && recommendedProduction > 0) {
        production = await Production.create({
          product: product._id,
          vendor: vendor._id,
          currentStock: product.stock,
          forecastedDemand,
          safetyStock: product.safetyStock,
          productionCapacity: product.productionCapacity,
          requiredProduction,
          recommendedProduction,
          hikeLabel,
          hikePercentage: Math.round(demandGrowth),
          reason,
          demandGrowth: Math.round(demandGrowth * 100) / 100
        });
      } else if (production && production.status === 'pending') {
        production.forecastedDemand = forecastedDemand;
        production.currentStock = product.stock;
        production.requiredProduction = requiredProduction;
        production.recommendedProduction = recommendedProduction;
        production.hikeLabel = hikeLabel;
        production.hikePercentage = Math.round(demandGrowth);
        production.reason = reason;
        production.demandGrowth = Math.round(demandGrowth * 100) / 100;
        await production.save();
      } else if (production) {
        production.currentStock = product.stock;
        await production.save();
      }

      if (production && (production.status !== 'pending' || production.recommendedProduction > 0)) {
        recommendations.push(production);
      }
    }

    const recentCompleted = await Production.find({
      vendor: vendor._id,
      status: 'completed'
    }).sort('-createdAt').limit(20).select('_id');
    const productionIds = [...recommendations, ...recentCompleted].map(plan => plan._id);
    const populatedRecommendations = await Production.find({ _id: { $in: productionIds } })
      .populate('product', 'name sku images productionCapacity stock')
      .sort('-createdAt');
    
    res.status(200).json({ success: true, count: populatedRecommendations.length, data: populatedRecommendations });
  } catch (error) {
    next(error);
  }
};

exports.updateProductionAction = async (req, res, next) => {
  try {
    const action = typeof req.body?.action === 'string' ? req.body.action.trim().toLowerCase() : '';
    if (!['started', 'completed'].includes(action)) {
      return res.status(400).json({ success: false, message: 'Action must be started or completed' });
    }

    const vendor = await Vendor.findOne({ user: req.user.id });
    const currentProduction = await Production.findOne({ _id: req.params.id, vendor: vendor._id });
    if (!currentProduction) return res.status(404).json({ success: false, message: 'Production record not found' });

    const currentStatus = currentProduction.status === 'IN_PROGRESS'
      ? 'started'
      : currentProduction.status.toLowerCase();
    if (!isValidProductionTransition(currentStatus, action)) {
      return res.status(409).json({ success: false, message: `Cannot mark ${currentStatus} production as ${action}` });
    }
    if (action === 'completed' && (!Number.isInteger(currentProduction.recommendedProduction) || currentProduction.recommendedProduction < 1)) {
      return res.status(409).json({ success: false, message: 'Production plan has no valid restock quantity' });
    }

    const production = await Production.findOneAndUpdate(
      { _id: currentProduction._id, vendor: vendor._id, status: currentProduction.status },
      { $set: { status: action, vendorAction: action } },
      { new: true, runValidators: true }
    );
    if (!production) {
      return res.status(409).json({ success: false, message: 'Production status changed. Refresh and try again.' });
    }
    
    if (action === 'completed') {
      const product = await Product.findOneAndUpdate(
        { _id: production.product, vendor: vendor._id },
        { $inc: { stock: production.recommendedProduction } },
        { new: true }
      );
      if (!product) {
        await Production.findOneAndUpdate(
          { _id: production._id, vendor: vendor._id, status: 'completed' },
          { $set: { status: 'started', vendorAction: 'started' } }
        );
        return res.status(404).json({ success: false, message: 'Product for this production plan was not found' });
      }

      production.currentStock = product.stock;
      await production.save();
      emitInventoryUpdated([product]);
    }

    await production.populate('product', 'name sku images productionCapacity stock');
    emitProductionUpdated(production);
    res.status(200).json({ success: true, data: production });
  } catch (error) {
    next(error);
  }
};

exports.updateProductionTarget = async (req, res, next) => {
  try {
    const recommendedProduction = Number(req.body?.recommendedProduction);
    if (!Number.isInteger(recommendedProduction) || recommendedProduction < 1) {
      return res.status(400).json({ success: false, message: 'Production target must be a positive whole number' });
    }

    const vendor = await Vendor.findOne({ user: req.user.id });
    const production = await Production.findOneAndUpdate(
      { _id: req.params.id, vendor: vendor._id, status: 'pending' },
      {
        $set: {
          requiredProduction: recommendedProduction,
          recommendedProduction
        }
      },
      { new: true, runValidators: true }
    );
    if (!production) {
      const existing = await Production.findOne({ _id: req.params.id, vendor: vendor._id }).select('status');
      if (!existing) return res.status(404).json({ success: false, message: 'Production record not found' });
      return res.status(409).json({ success: false, message: 'Only pending production targets can be changed' });
    }

    await production.populate('product', 'name sku images productionCapacity stock');
    emitProductionUpdated(production);
    res.status(200).json({ success: true, data: production });
  } catch (error) {
    next(error);
  }
};
