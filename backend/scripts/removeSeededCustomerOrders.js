const mongoose = require('mongoose');
const dotenv = require('dotenv');

dotenv.config({ path: __dirname + '/../.env' });

const User = require('../models/User');
const Order = require('../models/Order');
const Invoice = require('../models/Invoice');
const Commission = require('../models/Commission');

const run = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    const demoCustomers = await User.find({
      role: 'customer',
      name: /^Customer (?:[1-9]|10)$/,
      email: /^customer(?:[1-9]|10)@example\.com$/i
    }).select('_id name email');
    const customerIds = demoCustomers.map((customer) => customer._id);
    const orders = customerIds.length
      ? await Order.find({ customer: { $in: customerIds } }).select('_id orderNumber customer')
      : [];
    const orderIds = orders.map((order) => order._id);

    const invoiceCount = orderIds.length ? await Invoice.countDocuments({ order: { $in: orderIds } }) : 0;
    const commissionCount = orderIds.length ? await Commission.countDocuments({ order: { $in: orderIds } }) : 0;

    console.log(`Matched demo customers: ${demoCustomers.length}`);
    console.log(`Matched orders: ${orders.length}`);
    console.log(`Related invoices: ${invoiceCount}`);
    console.log(`Related commissions: ${commissionCount}`);

    if (!process.argv.includes('--confirm')) {
      console.log('Dry run only. Re-run with --confirm to remove these records.');
      return;
    }

    if (!orderIds.length) {
      console.log('No seeded customer orders to remove.');
      return;
    }

    await Invoice.deleteMany({ order: { $in: orderIds } });
    await Commission.deleteMany({ order: { $in: orderIds } });
    const result = await Order.deleteMany({ _id: { $in: orderIds } });
    console.log(`Removed ${result.deletedCount} seeded customer orders and their related invoices and commissions.`);
  } catch (error) {
    console.error(`Unable to remove seeded customer orders: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

run();
