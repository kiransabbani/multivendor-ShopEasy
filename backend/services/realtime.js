const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Vendor = require('../models/Vendor');

let io;

const initializeRealtime = (server, allowedOrigins) => {
  io = new Server(server, {
    cors: {
      origin: allowedOrigins,
      methods: ['GET', 'POST'],
      credentials: true
    },
    pingInterval: 25000,
    pingTimeout: 20000,
    transports: ['polling', 'websocket']
  });

  io.use(async (socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) return next();

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
      if (typeof decoded !== 'object' || !decoded.id) {
        return next(new Error('Not authorized'));
      }
    } catch (error) {
      return next(new Error('Not authorized'));
    }

    try {
      const user = await User.findById(decoded.id).select('_id role isActive');
      if (!user?.isActive) return next(new Error('Not authorized'));

      const userId = user._id.toString();
      socket.data.user = { id: userId, role: user.role };
      socket.join(`user:${userId}`);
      socket.join(`role:${user.role}`);

      if (user.role === 'vendor') {
        const vendor = await Vendor.findOne({ user: user._id }).select('_id status');
        if (vendor && ['approved', 'active'].includes(vendor.status)) {
          socket.join(`vendor:${vendor._id}`);
        }
      }

      return next();
    } catch (error) {
      return next(error);
    }
  });

  return io;
};

const emitOrderEvent = (eventName, order) => {
  if (!io || !order) return;

  const orderId = order._id?.toString();
  const customerId = order.customer?._id?.toString() || order.customer?.toString();
  const vendorId = order.vendor?._id?.toString() || order.vendor?.toString();
  if (!orderId) return;

  const payload = {
    orderId,
    orderNumber: order.orderNumber,
    status: order.status,
    vendorId
  };
  const rooms = ['role:admin'];
  if (customerId) rooms.push(`user:${customerId}`);
  if (vendorId) rooms.push(`vendor:${vendorId}`);

  let broadcast = io.to(rooms[0]);
  for (const room of rooms.slice(1)) {
    broadcast = broadcast.to(room);
  }
  broadcast.emit(eventName, payload);
};

const emitInventoryUpdated = (products, action = 'updated') => {
  if (!io || !Array.isArray(products) || products.length === 0) return;

  const updates = products.map((product) => ({
    productId: (product._id || product.productId)?.toString(),
    vendorId: (product.vendor?._id || product.vendor)?.toString(),
    stock: product.stock,
    sold: product.sold
  })).filter((product) => product.productId);

  if (updates.length > 0) {
    io.emit('inventory:updated', { action, products: updates });
  }
};

const emitProductionUpdated = (production) => {
  if (!io || !production) return;

  const productionId = production._id?.toString();
  const vendorId = (production.vendor?._id || production.vendor)?.toString();
  if (!productionId || !vendorId) return;

  io.to(`vendor:${vendorId}`).emit('production:updated', {
    productionId,
    vendorId,
    status: production.status,
    currentStock: production.currentStock,
    recommendedProduction: production.recommendedProduction,
    updatedAt: new Date().toISOString()
  });
};

const emitForecastUpdated = (forecast) => {
  if (!io || !forecast) return;

  const productId = (forecast.product?._id || forecast.product)?.toString();
  const vendorId = (forecast.vendor?._id || forecast.vendor)?.toString();
  if (!productId || !vendorId) return;

  io.to(`vendor:${vendorId}`).emit('forecast:updated', {
    productId,
    vendorId,
    forecastDate: forecast.forecastDate
  });
};

const emitReviewUpdated = (product) => {
  if (!io || !product) return;
  io.emit('review:updated', {
    productId: (product._id || product.productId)?.toString(),
    vendorId: (product.vendor?._id || product.vendor)?.toString(),
    rating: product.rating,
    numReviews: product.numReviews
  });
};

const emitProductQueryUpdated = (query) => {
  if (!io || !query) return;

  const queryId = query._id?.toString();
  const vendorId = (query.vendor?._id || query.vendor)?.toString();
  if (!queryId || !vendorId) return;

  io.to('role:admin').to(`vendor:${vendorId}`).emit('product-query:updated', {
    queryId,
    vendorId,
    status: query.status,
    updatedAt: query.updatedAt
  });
};

module.exports = {
  initializeRealtime,
  emitOrderEvent,
  emitInventoryUpdated,
  emitProductionUpdated,
  emitForecastUpdated,
  emitReviewUpdated,
  emitProductQueryUpdated
};
