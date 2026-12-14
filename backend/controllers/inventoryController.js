const Product = require('../models/Product');
const Vendor = require('../models/Vendor');
const Order = require('../models/Order');
const calculateInventoryMetrics = require('../utils/inventoryMetrics');
const { emitInventoryUpdated } = require('../services/realtime');

exports.getInventory = async (req, res, next) => {
  try {
    const vendor = await Vendor.findOne({ user: req.user.id });
    const products = await Product.find({ vendor: vendor._id });
    const analysisStart = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const orders = await Order.find({
      vendor: vendor._id,
      createdAt: { $gte: analysisStart },
      status: { $nin: ['cancelled', 'returned'] }
    }).select('items.product items.quantity').lean();
    const orderedUnitsByProduct = new Map();

    for (const order of orders) {
      for (const item of order.items) {
        const productId = String(item.product);
        orderedUnitsByProduct.set(
          productId,
          (orderedUnitsByProduct.get(productId) || 0) + item.quantity
        );
      }
    }

    const inventoryData = [];

    for (const product of products) {
      const metrics = calculateInventoryMetrics(
        product,
        orderedUnitsByProduct.get(product._id.toString()) || 0
      );

      inventoryData.push({
        product: {
          _id: product._id,
          name: product.name,
          sku: product.sku,
          image: product.images[0]
        },
        currentStock: product.stock,
        safetyStock: product.safetyStock,
        ...metrics
      });
    }

    res.status(200).json({ success: true, count: inventoryData.length, data: inventoryData });
  } catch (error) {
    next(error);
  }
};

exports.updateStock = async (req, res, next) => {
  try {
    const { stock } = req.body;
    const vendor = await Vendor.findOne({ user: req.user.id });
    
    const product = await Product.findOneAndUpdate(
      { _id: req.params.productId, vendor: vendor._id },
      { stock },
      { new: true }
    );
    
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
    
    emitInventoryUpdated([product]);
    res.status(200).json({ success: true, data: product });
  } catch (error) {
    next(error);
  }
};
