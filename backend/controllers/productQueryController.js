const mongoose = require('mongoose');
const Product = require('../models/Product');
const ProductQuery = require('../models/ProductQuery');
const { emitProductQueryUpdated } = require('../services/realtime');

const queryPopulation = [
  { path: 'vendor', select: 'storeName user status', populate: { path: 'user', select: 'name' } },
  { path: 'product', select: 'name sku' },
  { path: 'messages.sender', select: 'name role' }
];

const populateQuery = (query) => query.populate(queryPopulation);

const isVendorOwner = (query, userId) => (
  query.vendor?.user?._id?.toString() === userId.toString()
  || query.vendor?.user?.toString() === userId.toString()
);

const canVendorAccessQuery = (query, userId) => (
  isVendorOwner(query, userId) && ['approved', 'active'].includes(query.vendor?.status)
);

const canVendorUpdateStatus = (role, status) => role !== 'vendor' || status === 'resolved';

const findAccessibleQuery = async (id, user) => {
  if (!mongoose.isValidObjectId(id)) return null;
  const query = await populateQuery(ProductQuery.findById(id));
  if (!query) return null;
  if (user.role === 'vendor' && !canVendorAccessQuery(query, user._id)) {
    return null;
  }
  return query;
};

exports.canVendorAccessQuery = canVendorAccessQuery;
exports.canVendorUpdateStatus = canVendorUpdateStatus;

exports.listQueries = async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.role === 'vendor') {
      const vendor = await require('../models/Vendor').findOne({ user: req.user._id });
      if (!vendor || !['approved', 'active'].includes(vendor.status)) {
        return res.status(403).json({ success: false, message: 'Vendor account is not approved or is suspended' });
      }
      filter.vendor = vendor._id;
    }

    const queries = await populateQuery(ProductQuery.find(filter).sort({ updatedAt: -1 }).limit(100));
    res.status(200).json({ success: true, data: queries });
  } catch (error) {
    next(error);
  }
};

exports.createQuery = async (req, res, next) => {
  try {
    const { productId, message } = req.body || {};
    if (!mongoose.isValidObjectId(productId)
      || typeof message !== 'string'
      || !message.trim()
      || message.trim().length > 5000) {
      return res.status(400).json({ success: false, message: 'Select a product and enter a message of up to 5000 characters' });
    }

    const product = await Product.findOne({ _id: productId, vendor: req.vendor._id }).select('_id name');
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found in your store' });
    }

    const query = await ProductQuery.create({
      vendor: req.vendor._id,
      product: product._id,
      subject: `Question about ${product.name}`.slice(0, 160),
      messages: [{ sender: req.user._id, senderRole: 'vendor', content: message.trim() }]
    });
    const populatedQuery = await populateQuery(ProductQuery.findById(query._id));
    emitProductQueryUpdated(populatedQuery);
    res.status(201).json({ success: true, data: populatedQuery });
  } catch (error) {
    next(error);
  }
};

exports.sendMessage = async (req, res, next) => {
  try {
    const { message } = req.body || {};
    if (typeof message !== 'string' || !message.trim() || message.trim().length > 5000) {
      return res.status(400).json({ success: false, message: 'Message must contain 1 to 5000 characters' });
    }

    const query = await findAccessibleQuery(req.params.id, req.user);
    if (!query) return res.status(404).json({ success: false, message: 'Product query not found' });
    if (query.status !== 'open') {
      return res.status(400).json({ success: false, message: 'Reopen this query before sending a message' });
    }

    query.messages.push({
      sender: req.user._id,
      senderRole: req.user.role,
      content: message.trim()
    });
    await query.save();
    const populatedQuery = await populateQuery(ProductQuery.findById(query._id));
    emitProductQueryUpdated(populatedQuery);
    res.status(201).json({ success: true, data: populatedQuery });
  } catch (error) {
    next(error);
  }
};

exports.updateQueryStatus = async (req, res, next) => {
  try {
    const { status } = req.body || {};
    if (!['open', 'resolved'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Status must be open or resolved' });
    }

    const query = await findAccessibleQuery(req.params.id, req.user);
    if (!query) return res.status(404).json({ success: false, message: 'Product query not found' });
    if (!canVendorUpdateStatus(req.user.role, status)) {
      return res.status(403).json({ success: false, message: 'Vendors can only end a product chat' });
    }
    query.status = status;
    await query.save();
    const populatedQuery = await populateQuery(ProductQuery.findById(query._id));
    emitProductQueryUpdated(populatedQuery);
    res.status(200).json({ success: true, data: populatedQuery });
  } catch (error) {
    next(error);
  }
};
