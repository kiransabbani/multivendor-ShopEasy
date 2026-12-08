const User = require('../models/User');

exports.getProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    res.status(200).json({ success: true, data: user });
  } catch (error) {
    next(error);
  }
};

exports.updateProfile = async (req, res, next) => {
  try {
    const { name, phone } = req.body;
    const user = await User.findByIdAndUpdate(req.user.id, { name, phone }, { new: true, runValidators: true });
    res.status(200).json({ success: true, data: user });
  } catch (error) {
    next(error);
  }
};

exports.addAddress = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    if (req.body.isDefault) {
      user.addresses.forEach(addr => addr.isDefault = false);
    }
    user.addresses.push(req.body);
    await user.save();
    res.status(200).json({ success: true, data: user.addresses });
  } catch (error) {
    next(error);
  }
};

exports.updateAddress = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    const address = user.addresses.id(req.params.id);
    if (!address) {
      return res.status(404).json({ success: false, message: 'Address not found' });
    }
    
    if (req.body.isDefault) {
      user.addresses.forEach(addr => addr.isDefault = false);
    }
    
    address.set(req.body);
    await user.save();
    res.status(200).json({ success: true, data: user.addresses });
  } catch (error) {
    next(error);
  }
};

exports.deleteAddress = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    user.addresses.pull(req.params.id);
    await user.save();
    res.status(200).json({ success: true, data: user.addresses });
  } catch (error) {
    next(error);
  }
};

exports.getPreferences = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    res.status(200).json({ success: true, data: user.preferences });
  } catch (error) {
    next(error);
  }
};

exports.updatePreferences = async (req, res, next) => {
  try {
    const updates = {};
    const body = req.body || {};
    const allowedKeys = {
      browse: ['category', 'minPrice', 'maxPrice', 'rating', 'inStockOnly', 'sortBy'],
      vendorAnalytics: ['range'],
      checkout: ['paymentMethod']
    };

    for (const [section, values] of Object.entries(body)) {
      if (!Object.prototype.hasOwnProperty.call(allowedKeys, section)
        || !values || typeof values !== 'object' || Array.isArray(values)) {
        return res.status(400).json({ success: false, message: 'Invalid preference data' });
      }

      for (const [key, value] of Object.entries(values)) {
        if (!allowedKeys[section].includes(key)) {
          return res.status(400).json({ success: false, message: `Unsupported preference: ${key}` });
        }
        updates[`${section}.${key}`] = value;
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ success: false, message: 'At least one preference is required' });
    }

    const browse = body.browse || {};
    if (Object.prototype.hasOwnProperty.call(browse, 'category')
      && (typeof browse.category !== 'string' || browse.category.length > 100)) {
      return res.status(400).json({ success: false, message: 'Invalid browse category' });
    }
    for (const key of ['minPrice', 'maxPrice']) {
      if (Object.prototype.hasOwnProperty.call(browse, key)
        && (typeof browse[key] !== 'string' || !/^\d{0,10}$/.test(browse[key]))) {
        return res.status(400).json({ success: false, message: `Invalid ${key} preference` });
      }
    }
    if (browse.minPrice && browse.maxPrice && Number(browse.minPrice) > Number(browse.maxPrice)) {
      return res.status(400).json({ success: false, message: 'Minimum price cannot exceed maximum price' });
    }
    if (Object.prototype.hasOwnProperty.call(browse, 'rating')
      && (!Number.isFinite(browse.rating) || browse.rating < 0 || browse.rating > 5)) {
      return res.status(400).json({ success: false, message: 'Invalid rating preference' });
    }
    if (Object.prototype.hasOwnProperty.call(browse, 'inStockOnly') && typeof browse.inStockOnly !== 'boolean') {
      return res.status(400).json({ success: false, message: 'Invalid stock preference' });
    }
    const sortOptions = ['recommended', 'price_asc', 'price_desc', 'newest', 'rating', 'popular', 'best_selling'];
    if (Object.prototype.hasOwnProperty.call(browse, 'sortBy') && !sortOptions.includes(browse.sortBy)) {
      return res.status(400).json({ success: false, message: 'Invalid sort preference' });
    }
    const analytics = body.vendorAnalytics || {};
    if (Object.prototype.hasOwnProperty.call(analytics, 'range') && !['7d', '30d', '1y'].includes(analytics.range)) {
      return res.status(400).json({ success: false, message: 'Invalid analytics range preference' });
    }
    const checkout = body.checkout || {};
    if (Object.prototype.hasOwnProperty.call(checkout, 'paymentMethod')
      && !['cod', 'online'].includes(checkout.paymentMethod)) {
      return res.status(400).json({ success: false, message: 'Invalid payment method preference' });
    }

    const user = await User.findById(req.user.id);
    for (const [path, value] of Object.entries(updates)) {
      const [section, key] = path.split('.');
      if (!user.preferences[section]) user.preferences[section] = {};
      user.preferences[section][key] = value;
    }
    await user.save();

    res.status(200).json({ success: true, data: user.preferences });
  } catch (error) {
    next(error);
  }
};
