const Order = require('../models/Order');
const Product = require('../models/Product');
const Category = require('../models/Category');
const Vendor = require('../models/Vendor');
const User = require('../models/User');
const Commission = require('../models/Commission');
const moment = require('moment');

exports.getVendorAnalytics = async (req, res, next) => {
  try {
    const vendor = await Vendor.findOne({ user: req.user.id });
    if (!vendor) return res.status(404).json({ success: false, message: 'Vendor not found' });

    const requestedRange = req.query.range;
    const range = ['7d', '30d', '1y'].includes(requestedRange) ? requestedRange : '30d';
    const trendByMonth = range === '1y';
    const rangeStart = trendByMonth
      ? moment().startOf('year')
      : moment().startOf('day').subtract(range === '7d' ? 6 : 29, 'days');
    const today = moment().startOf('day');
    const startOfWeek = moment().startOf('week');
    const startOfMonth = moment().startOf('month');

    const orders = await Order.find({
      vendor: vendor._id,
      status: { $ne: 'cancelled' },
      createdAt: { $gte: rangeStart.toDate() }
    }).sort({ createdAt: 1 }).populate({
      path: 'items.product',
      select: 'category rating'
    });
    const categoryIds = [...new Set(orders.flatMap(order =>
      order.items.map(item => item.product?.category?.toString()).filter(Boolean)
    ))];
    const categories = await Category.find({ _id: { $in: categoryIds } }).select('name');
    const categoryNames = new Map(categories.map(category => [category._id.toString(), category.name]));

    const salesSummary = { today: 0, thisWeek: 0, thisMonth: 0, total: 0 };
    const revenueSummary = { today: 0, thisWeek: 0, thisMonth: 0, total: 0 };
    const ordersCount = { today: 0, thisWeek: 0, thisMonth: 0, total: orders.length };
    const productSales = new Map();
    const categorySales = new Map();
    const trendSales = new Map();

    orders.forEach(order => {
      const orderDate = moment(order.createdAt);
      const itemsSold = order.items.reduce((total, item) => total + item.quantity, 0);
      salesSummary.total += itemsSold;
      revenueSummary.total += order.subtotal;

      if (orderDate.isSameOrAfter(today)) {
        ordersCount.today++;
        salesSummary.today += itemsSold;
        revenueSummary.today += order.subtotal;
      }
      if (orderDate.isSameOrAfter(startOfWeek)) {
        ordersCount.thisWeek++;
        salesSummary.thisWeek += itemsSold;
        revenueSummary.thisWeek += order.subtotal;
      }
      if (orderDate.isSameOrAfter(startOfMonth)) {
        ordersCount.thisMonth++;
        salesSummary.thisMonth += itemsSold;
        revenueSummary.thisMonth += order.subtotal;
      }

      const trendKey = orderDate.format(trendByMonth ? 'YYYY-MM' : 'YYYY-MM-DD');
      trendSales.set(trendKey, (trendSales.get(trendKey) || 0) + itemsSold);

      order.items.forEach(item => {
        const product = item.product?._id ? item.product : null;
        const productId = product?._id?.toString() || item.product?.toString() || item.name;
        const productStats = productSales.get(productId) || {
          _id: product?._id || productId,
          name: item.name || 'Product',
          sold: 0,
          revenue: 0,
          rating: product?.rating || null
        };
        productStats.sold += item.quantity;
        productStats.revenue += item.price * item.quantity;
        productSales.set(productId, productStats);

        const categoryName = product?.category
          ? categoryNames.get(product.category.toString()) || 'Uncategorized'
          : 'Uncategorized';
        categorySales.set(categoryName, (categorySales.get(categoryName) || 0) + item.quantity);
      });
    });

    const trendEnd = moment().startOf(trendByMonth ? 'month' : 'day');
    const salesTrend = [];
    for (const date = rangeStart.clone().startOf(trendByMonth ? 'month' : 'day'); date.isSameOrBefore(trendEnd); date.add(1, trendByMonth ? 'month' : 'day')) {
      const key = date.format(trendByMonth ? 'YYYY-MM' : 'YYYY-MM-DD');
      salesTrend.push({
        label: date.format(trendByMonth ? 'MMM YYYY' : 'DD MMM'),
        sales: trendSales.get(key) || 0
      });
    }

    const bestSellingProducts = [...productSales.values()]
      .sort((a, b) => b.sold - a.sold)
      .slice(0, 5);
    const categoryWiseSales = [...categorySales.entries()]
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    const products = await Product.find({ vendor: vendor._id }).select('stock minStockLevel safetyStock');
    const inventoryStatus = { overstock: 0, sufficient: 0, low: 0, critical: 0 };
    for (const product of products) {
      if (product.stock <= product.minStockLevel) inventoryStatus.critical++;
      else if (product.stock <= product.safetyStock) inventoryStatus.low++;
      else inventoryStatus.sufficient++;
    }

    res.status(200).json({
      success: true,
      data: {
        range,
        salesSummary,
        revenueSummary,
        ordersCount,
        avgOrderValue: ordersCount.total ? revenueSummary.total / ordersCount.total : 0,
        bestSellingProducts,
        categoryWiseSales,
        salesTrend,
        inventoryStatus
      }
    });
  } catch (error) {
    next(error);
  }
};

exports.getAdminAnalytics = async (req, res, next) => {
  try {
    const totalUsers = await User.countDocuments({ role: 'customer' });
    const totalVendors = await Vendor.countDocuments();
    const totalProducts = await Product.countDocuments();
    const totalOrders = await Order.countDocuments();
    const pendingVendors = await Vendor.countDocuments({ status: 'pending' });
    const approvedVendors = await Vendor.countDocuments({ status: { $in: ['approved', 'active'] } });
    const pendingOrders = await Order.countDocuments({ status: { $in: ['pending', 'confirmed', 'processing'] } });
    const startOfDay = moment().startOf('day').toDate();

    const orders = await Order.find({ status: { $nin: ['cancelled', 'returned'] } }).select('totalAmount');
    const totalRevenue = orders.reduce((acc, order) => acc + (order.totalAmount || 0), 0);
    const todayOrders = await Order.find({
      createdAt: { $gte: startOfDay },
      status: { $nin: ['cancelled', 'returned'] }
    }).select('totalAmount');
    const todaySales = todayOrders.reduce((acc, order) => acc + (order.totalAmount || 0), 0);
    
    const commissions = await Commission.find();
    const totalCommission = commissions.reduce((acc, comm) => acc + comm.commissionAmount, 0);
    const platformRevenue = totalCommission; // Simplification

    const vendors = await Vendor.find().sort('-totalRevenue').limit(5).populate('user', 'name email');
    const topVendors = vendors.map(v => ({ name: v.storeName, revenue: v.totalRevenue, sales: v.totalSales }));

    const products = await Product.find().sort('-sold').limit(5).populate('vendor', 'storeName');
    const topProducts = products.map(p => ({ name: p.name, vendor: p.vendor.storeName, sold: p.sold }));

    const twelveMonthsAgo = moment().subtract(12, 'months').toDate();
    const monthlySalesData = await Order.aggregate([
      { $match: { createdAt: { $gte: twelveMonthsAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } },
          revenue: { $sum: "$totalAmount" },
          orders: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);
    const monthlySales = monthlySalesData.map(d => ({ month: d._id, revenue: d.revenue, orders: d.orders }));

    // Category distribution
    const categoryDistributionData = await Product.aggregate([
      {
        $group: {
          _id: "$category",
          count: { $sum: 1 }
        }
      }
    ]);
    await Product.populate(categoryDistributionData, { path: '_id', model: 'Category', select: 'name' });
    const categoryDistribution = categoryDistributionData.map(d => ({ category: d._id ? d._id.name : 'Unknown', count: d.count }));

    // Order status distribution
    const orderStatusData = await Order.aggregate([
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 }
        }
      }
    ]);
    const orderStatusDistribution = orderStatusData.map(d => ({ status: d._id, count: d.count }));

    const vendorGrowth = await Vendor.aggregate([
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          vendors: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    res.status(200).json({
      success: true,
      data: {
        totalUsers,
        totalVendors,
        totalProducts,
        totalOrders,
        pendingVendors,
        approvedVendors,
        pendingOrders,
        totalRevenue,
        todaySales,
        totalCommission,
        platformRevenue,
        topVendors,
        topProducts,
        monthlySales,
        categoryDistribution,
        orderStatusDistribution,
        vendorGrowth: vendorGrowth.map(item => ({ date: item._id, vendors: item.vendors }))
      }
    });
  } catch (error) {
    next(error);
  }
};
