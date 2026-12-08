const mongoose = require('mongoose');
const dotenv = require('dotenv');
const moment = require('moment');
const crypto = require('crypto');

// Load env vars
dotenv.config({ path: __dirname + '/../.env' });

// Load models
const User = require('../models/User');
const Vendor = require('../models/Vendor');
const Category = require('../models/Category');
const Product = require('../models/Product');
const Order = require('../models/Order');
const Invoice = require('../models/Invoice');
const Commission = require('../models/Commission');
const SalesHistory = require('../models/SalesHistory');

const categoriesData = [
  { name: 'Electronics', icon: '💻' },
  { name: 'Clothing', icon: '👕' },
  { name: 'Home & Living', icon: '🏠' },
  { name: 'Sports', icon: '⚽' },
  { name: 'Books', icon: '📚' },
  { name: 'Beauty', icon: '💄' },
  { name: 'Toys', icon: '🎮' },
  { name: 'Food & Grocery', icon: '🛒' }
];

const vendorsData = [
  {
    storeName: 'Demo Vendor Store',
    desc: 'A seeded vendor account for exploring the ShopEasy vendor dashboard.'
  }
];

const productsData = [];

const importData = async () => {
  try {
    await User.deleteMany();
    await Vendor.deleteMany();
    await Category.deleteMany();
    await Product.deleteMany();
    await Order.deleteMany();
    await Invoice.deleteMany();
    await Commission.deleteMany();
    await SalesHistory.deleteMany();

    console.log('Data Cleared...');

    // Users
    const adminUser = await User.create({ name: 'Admin', email: 'admin@multivendor.com', password: 'admin123', role: 'admin' });
    
    const vendorUsers = [];
    const vendors = [];
    for (let i = 0; i < vendorsData.length; i++) {
      const user = await User.create({ name: `Vendor ${i+1}`, email: `vendor${i+1}@multivendor.com`, password: 'vendor123', role: 'vendor' });
      vendorUsers.push(user);
      const vendor = await Vendor.create({
        user: user._id,
        storeName: vendorsData[i].storeName,
        storeDescription: vendorsData[i].desc,
        status: 'approved'
      });
      vendors.push(vendor);
    }

    const customers = [];
    for (let i = 1; i <= 10; i++) {
      const user = await User.create({ name: `Customer ${i}`, email: `customer${i}@example.com`, password: 'customer123', role: 'customer' });
      customers.push(user);
    }

    // Categories
    const categories = [];
    for (const cat of categoriesData) {
      const category = await Category.create({ name: cat.name, slug: cat.name.toLowerCase().replace(/ /g, '-'), icon: cat.icon });
      categories.push(category);
    }

    // Products
    const products = [];
    for (const p of productsData) {
      const product = await Product.create({
        name: p.name,
        description: `Description for ${p.name}`,
        price: p.price,
        stock: p.stock,
        vendor: vendors[p.vendorIndex]._id,
        category: categories[p.catIndex]._id,
        minStockLevel: 10,
        safetyStock: Math.floor(Math.random() * 30) + 20,
        productionCapacity: Math.floor(Math.random() * 200) + 100,
        leadTime: Math.floor(Math.random() * 5) + 5,
        images: ['https://via.placeholder.com/150']
      });
      products.push(product);
    }

    // Sales History (90 days)
    const currentSeason = 'autumn'; // Or derive from date
    for (const product of products) {
      let baseDemand;
      if (product.category.toString() === categories[0]._id.toString()) baseDemand = 15;
      else if (product.category.toString() === categories[1]._id.toString()) baseDemand = 20;
      else if (product.category.toString() === categories[4]._id.toString()) baseDemand = 10;
      else if (product.category.toString() === categories[3]._id.toString()) baseDemand = 7;
      else baseDemand = 5;

      for (let i = 90; i > 0; i--) {
        const date = moment().subtract(i, 'days').toDate();
        const isWeekend = moment(date).isoWeekday() > 5;
        const multiplier = isWeekend ? 1.3 : 1;
        const noise = (Math.random() * 0.4) + 0.8; // 0.8 to 1.2
        const quantitySold = Math.round(baseDemand * multiplier * noise);

        if (quantitySold > 0) {
          await SalesHistory.create({
            product: product._id,
            vendor: product.vendor,
            date,
            quantitySold,
            revenue: quantitySold * product.price,
            price: product.price,
            season: currentSeason
          });
          
          product.sold += quantitySold;
        }
      }
      await product.save();
    }

    // Orders (30 orders)
    for (let i = 0; i < 30 && vendors.length > 0; i++) {
      const customer = customers[Math.floor(Math.random() * customers.length)];
      const vendor = vendors[Math.floor(Math.random() * vendors.length)];
      const vendorProducts = products.filter(p => p.vendor.toString() === vendor._id.toString());
      
      if (vendorProducts.length === 0) continue;

      const numItems = Math.floor(Math.random() * 3) + 1;
      const items = [];
      let subtotal = 0;

      for (let j = 0; j < numItems; j++) {
        const product = vendorProducts[Math.floor(Math.random() * vendorProducts.length)];
        const quantity = Math.floor(Math.random() * 3) + 1;
        items.push({
          product: product._id,
          name: product.name,
          price: product.price,
          quantity,
          image: product.images[0]
        });
        subtotal += product.price * quantity;
      }

      const tax = subtotal * 0.18;
      const deliveryCharge = 50;
      const totalAmount = subtotal + tax + deliveryCharge;
      const status = ['pending', 'processing', 'shipped', 'delivered'][Math.floor(Math.random() * 4)];

      const orderNumber = 'ORD-' + crypto.randomBytes(4).toString('hex').toUpperCase();

      const order = await Order.create({
        orderNumber,
        customer: customer._id,
        vendor: vendor._id,
        items,
        paymentMethod: 'online',
        paymentStatus: status === 'delivered' ? 'paid' : 'pending',
        status,
        subtotal,
        tax,
        deliveryCharge,
        totalAmount,
        createdAt: moment().subtract(Math.floor(Math.random() * 30), 'days').toDate()
      });

      const invoiceNumber = 'INV-' + crypto.randomBytes(4).toString('hex').toUpperCase();
      await Invoice.create({
        invoiceNumber,
        order: order._id,
        customer: customer._id,
        vendor: vendor._id,
        items,
        subtotal,
        tax,
        deliveryCharge,
        totalAmount,
        paymentStatus: order.paymentStatus,
        createdAt: order.createdAt
      });

      for (const item of items) {
        await Commission.create({
          order: order._id,
          product: item.product,
          vendor: vendor._id,
          productPrice: item.price,
          commissionRate: 0.10,
          commissionAmount: item.price * item.quantity * 0.10,
          vendorEarnings: (item.price * item.quantity) * 0.90,
          createdAt: order.createdAt
        });
      }

      vendor.totalSales += items.reduce((acc, it) => acc + it.quantity, 0);
      vendor.totalRevenue += subtotal;
      await vendor.save();
    }

    console.log(`Users: ${await User.countDocuments()}`);
    console.log(`Vendors: ${await Vendor.countDocuments()}`);
    console.log(`Categories: ${await Category.countDocuments()}`);
    console.log(`Products: ${await Product.countDocuments()}`);
    console.log(`Sales History: ${await SalesHistory.countDocuments()}`);
    console.log(`Orders: ${await Order.countDocuments()}`);
    console.log('Data Imported!');
    process.exit();
  } catch (error) {
    console.error(error);
    process.exit(1);
  }
};

const seed = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    await importData();
  } catch (error) {
    console.error(error);
    process.exit(1);
  }
};

seed();
