const mongoose = require('mongoose');

const MessageSchema = new mongoose.Schema({
  sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  senderRole: { type: String, enum: ['admin', 'vendor'], required: true },
  content: { type: String, required: true, maxlength: 5000 },
  createdAt: { type: Date, default: Date.now }
});

const ProductQuerySchema = new mongoose.Schema({
  vendor: { type: mongoose.Schema.Types.ObjectId, ref: 'Vendor', required: true },
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  subject: { type: String, required: true, maxlength: 160 },
  status: { type: String, enum: ['open', 'resolved'], default: 'open' },
  messages: { type: [MessageSchema], default: [] }
}, { timestamps: true });

ProductQuerySchema.index({ vendor: 1, updatedAt: -1 });
ProductQuerySchema.index({ status: 1, updatedAt: -1 });

module.exports = mongoose.model('ProductQuery', ProductQuerySchema);
