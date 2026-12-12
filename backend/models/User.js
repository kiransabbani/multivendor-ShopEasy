const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { PASSWORD_REQUIREMENTS, isPasswordValid } = require('../utils/passwordPolicy');

const AddressSchema = new mongoose.Schema({
  street: String,
  city: String,
  state: String,
  pincode: String,
  isDefault: { type: Boolean, default: false }
});

const PreferencesSchema = new mongoose.Schema({
  browse: {
    category: { type: String, default: '' },
    minPrice: { type: String, default: '0' },
    maxPrice: { type: String, default: '100000' },
    rating: { type: Number, min: 0, max: 5, default: 0 },
    inStockOnly: { type: Boolean, default: false },
    sortBy: {
      type: String,
      enum: ['recommended', 'price_asc', 'price_desc', 'newest', 'rating', 'popular', 'best_selling'],
      default: 'recommended'
    }
  },
  vendorAnalytics: {
    range: { type: String, enum: ['7d', '30d', '1y'], default: '30d' }
  },
  checkout: {
    paymentMethod: { type: String, enum: ['cod', 'online'], default: 'cod' }
  }
}, { _id: false });

const UserSchema = new mongoose.Schema({
  name: { type: String, required: [true, 'Please add a name'] },
  email: {
    type: String,
    required: [true, 'Please add an email'],
    unique: true,
    match: [
      /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/,
      'Please add a valid email'
    ]
  },
  password: {
    type: String,
    required: function() { return !this.googleId; },
    minlength: [8, PASSWORD_REQUIREMENTS],
    validate: {
      validator: isPasswordValid,
      message: PASSWORD_REQUIREMENTS
    },
    select: false
  },
  googleId: { type: String, unique: true, sparse: true, select: false },
  role: {
    type: String,
    enum: ['customer', 'admin', 'vendor'],
    default: 'customer'
  },
  isActive: { type: Boolean, default: true },
  phone: String,
  addresses: [AddressSchema],
  passwordResetOtpHash: { type: String, select: false },
  passwordResetOtpExpiresAt: { type: Date, select: false },
  passwordResetOtpAttempts: { type: Number, default: 0, select: false },
  passwordResetOtpLastSentAt: { type: Date, select: false },
  preferences: { type: PreferencesSchema, default: () => ({}) },
  createdAt: { type: Date, default: Date.now }
});

UserSchema.pre('save', async function(next) {
  if (!this.isModified('password')) {
    return next();
  }
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

UserSchema.methods.matchPassword = async function(enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('User', UserSchema);
