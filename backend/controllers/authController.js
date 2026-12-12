const User = require('../models/User');
const Vendor = require('../models/Vendor');
const Notification = require('../models/Notification');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { OAuth2Client } = require('google-auth-library');
const { isEmailConfigured, sendPasswordResetOtp } = require('../services/emailService');
const { PASSWORD_REQUIREMENTS, isPasswordValid } = require('../utils/passwordPolicy');

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
const PASSWORD_RESET_OTP_TTL_MS = 10 * 60 * 1000;
const PASSWORD_RESET_OTP_RESEND_MS = 60 * 1000;
const PASSWORD_RESET_MAX_ATTEMPTS = 5;
const PASSWORD_RESET_GENERIC_MESSAGE = 'If an account exists for that email, a password reset code will be sent.';

const hashPasswordResetOtp = (email, otp) => crypto
  .createHmac('sha256', process.env.JWT_SECRET)
  .update(`${email}:${otp}`)
  .digest('hex');

const clearPasswordResetOtp = (user) => {
  user.passwordResetOtpHash = undefined;
  user.passwordResetOtpExpiresAt = undefined;
  user.passwordResetOtpAttempts = 0;
};

const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRE });
};

exports.register = async (req, res, next) => {
  try {
    const { name, password, role, storeName, storeDescription, contactPhone } = req.body;
    const email = req.body.email?.trim().toLowerCase();
    const accountRole = role === 'vendor' ? 'vendor' : 'customer';

    if (!name?.trim() || !email || !password) {
      return res.status(400).json({ success: false, message: 'Name, email, and password are required' });
    }
    if (!isPasswordValid(password)) {
      return res.status(400).json({ success: false, message: PASSWORD_REQUIREMENTS });
    }

    const userExists = await User.findOne({ email });
    if (userExists) {
      return res.status(400).json({ success: false, message: 'User already exists' });
    }

    const user = await User.create({
      name,
      email,
      password,
      role: accountRole,
      phone: contactPhone
    });

    let vendor = null;
    if (accountRole === 'vendor') {
      if (!storeName) {
        await User.findByIdAndDelete(user._id);
        return res.status(400).json({ success: false, message: 'Store name is required for vendor' });
      }
      vendor = await Vendor.create({
        user: user._id,
        storeName,
        storeDescription,
        contactEmail: email,
        contactPhone
      });
    }

    const admins = await User.find({ role: 'admin', isActive: true }).select('_id');
    if (admins.length > 0) {
      await Notification.insertMany(admins.map(admin => ({
        user: admin._id,
        type: accountRole === 'vendor' ? 'vendor_registered' : 'customer_registered',
        title: accountRole === 'vendor' ? 'New Vendor Registration' : 'New Customer Registration',
        message: accountRole === 'vendor'
          ? `${storeName} has registered and is waiting for approval.`
          : `${name} (${email}) registered as a customer.`,
        priority: accountRole === 'vendor' ? 'high' : 'medium'
      })));
    }

    const token = generateToken(user._id);

    res.status(201).json({
      success: true,
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      },
      vendorId: vendor ? vendor._id : null,
      vendor
    });
  } catch (error) {
    next(error);
  }
};

exports.login = async (req, res, next) => {
  try {
    const { password } = req.body;
    const email = req.body.email?.trim().toLowerCase();

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Please provide email and password' });
    }

    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }
    if (!user.isActive) {
      return res.status(403).json({ success: false, message: 'This account is inactive' });
    }

    const token = generateToken(user._id);

    let vendorId = null;
    let vendor = null;
    if (user.role === 'vendor') {
      vendor = await Vendor.findOne({ user: user._id });
      if (vendor) vendorId = vendor._id;
      if (!vendor || !['approved', 'active'].includes(vendor.status)) {
        return res.status(403).json({ success: false, message: 'Your vendor account is awaiting approval or is suspended' });
      }
    }

    res.status(200).json({
      success: true,
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      },
      vendorId,
      vendor
    });
  } catch (error) {
    next(error);
  }
};

const handleGoogleAuth = async (req, res, next, isRegistration) => {
  try {
    const { credential } = req.body;
    if (!credential || !process.env.GOOGLE_CLIENT_ID) {
      return res.status(400).json({ success: false, message: 'Google sign-in is not configured' });
    }

    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID
    });
    const payload = ticket.getPayload();
    if (!payload?.sub || !payload.email || !payload.email_verified) {
      return res.status(401).json({ success: false, message: 'Google account could not be verified' });
    }

    const email = payload.email.trim().toLowerCase();
    let user = await User.findOne({ googleId: payload.sub });

    if (isRegistration) {
      const existingEmailUser = await User.findOne({ email });
      if (user || existingEmailUser) {
        return res.status(409).json({
          success: false,
          message: 'An account with this email already exists. Please sign in instead'
        });
      }

      user = await User.create({
        name: payload.name || email.split('@')[0],
        email,
        googleId: payload.sub,
        role: 'customer'
      });
    } else if (!user) {
      user = await User.findOne({ email }).select('+googleId');
      if (!user) {
        return res.status(404).json({
          success: false,
          message: 'No account found for this Google account. Please register first'
        });
      }
      if (user && user.role !== 'customer') {
        return res.status(403).json({ success: false, message: 'Google sign-in is available for customer accounts only' });
      }
      if (user && !user.isActive) {
        return res.status(403).json({ success: false, message: 'This account is inactive' });
      }
      if (user?.googleId && user.googleId !== payload.sub) {
        return res.status(409).json({ success: false, message: 'This email is linked to a different Google account' });
      }

      if (!user.googleId) {
        user.googleId = payload.sub;
        await user.save();
      }
    }

    if (user.role !== 'customer') {
      return res.status(403).json({ success: false, message: 'Google sign-in is available for customer accounts only' });
    }
    if (!user.isActive) {
      return res.status(403).json({ success: false, message: 'This account is inactive' });
    }

    if (isRegistration) {
      const admins = await User.find({ role: 'admin', isActive: true }).select('_id');
      if (admins.length > 0) {
        await Notification.insertMany(admins.map(admin => ({
          user: admin._id,
          type: 'customer_registered',
          title: 'New Customer Registration',
          message: `${user.name} (${email}) registered with Google.`,
          priority: 'medium'
        })));
      }
    }

    const token = generateToken(user._id);
    res.status(200).json({
      success: true,
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      },
      vendorId: null,
      vendor: null
    });
  } catch (error) {
    next(error);
  }
};

exports.googleLogin = (req, res, next) => handleGoogleAuth(req, res, next, false);
exports.googleRegister = (req, res, next) => handleGoogleAuth(req, res, next, true);

exports.requestPasswordReset = async (req, res, next) => {
  try {
    const email = req.body.email?.trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ success: false, message: 'Enter a valid email address' });
    }

    if (!isEmailConfigured()) {
      return res.status(503).json({
        success: false,
        message: 'Password reset email is not configured. Please contact support.'
      });
    }

    const user = await User.findOne({ email }).select(
      '+passwordResetOtpHash +passwordResetOtpExpiresAt +passwordResetOtpAttempts +passwordResetOtpLastSentAt'
    );
    if (user?.isActive) {
      const now = Date.now();
      const lastSentAt = user.passwordResetOtpLastSentAt?.getTime() || 0;
      if (now - lastSentAt >= PASSWORD_RESET_OTP_RESEND_MS) {
        const otp = crypto.randomInt(0, 1000000).toString().padStart(6, '0');
        user.passwordResetOtpHash = hashPasswordResetOtp(email, otp);
        user.passwordResetOtpExpiresAt = new Date(now + PASSWORD_RESET_OTP_TTL_MS);
        user.passwordResetOtpAttempts = 0;
        user.passwordResetOtpLastSentAt = new Date(now);
        await user.save();

        try {
          await sendPasswordResetOtp(email, otp);
        } catch (error) {
          clearPasswordResetOtp(user);
          await user.save();
          console.error('Password reset email delivery failed:', error.message);
        }
      }
    }

    return res.status(202).json({ success: true, message: PASSWORD_RESET_GENERIC_MESSAGE });
  } catch (error) {
    next(error);
  }
};

exports.resetPassword = async (req, res, next) => {
  try {
    const email = req.body.email?.trim().toLowerCase();
    const otp = req.body.otp?.trim();
    const newPassword = req.body.newPassword;

    if (!email || !otp || !newPassword) {
      return res.status(400).json({ success: false, message: 'Email, code, and new password are required' });
    }
    if (!/^\d{6}$/.test(otp)) {
      return res.status(400).json({ success: false, message: 'Enter the 6-digit code from your email' });
    }
    if (!isPasswordValid(newPassword)) {
      return res.status(400).json({ success: false, message: PASSWORD_REQUIREMENTS });
    }

    const user = await User.findOne({ email }).select(
      '+passwordResetOtpHash +passwordResetOtpExpiresAt +passwordResetOtpAttempts'
    );
    const isExpired = !user?.passwordResetOtpExpiresAt
      || user.passwordResetOtpExpiresAt.getTime() <= Date.now();
    if (!user?.isActive || !user.passwordResetOtpHash || isExpired) {
      if (user?.passwordResetOtpHash && isExpired) {
        clearPasswordResetOtp(user);
        await user.save();
      }
      return res.status(400).json({ success: false, message: 'Invalid or expired reset code' });
    }

    if ((user.passwordResetOtpAttempts || 0) >= PASSWORD_RESET_MAX_ATTEMPTS) {
      clearPasswordResetOtp(user);
      await user.save();
      return res.status(400).json({ success: false, message: 'Invalid or expired reset code' });
    }

    const storedHash = Buffer.from(user.passwordResetOtpHash, 'hex');
    const submittedHash = Buffer.from(hashPasswordResetOtp(email, otp), 'hex');
    const validOtp = storedHash.length === submittedHash.length
      && crypto.timingSafeEqual(storedHash, submittedHash);

    if (!validOtp) {
      user.passwordResetOtpAttempts = (user.passwordResetOtpAttempts || 0) + 1;
      if (user.passwordResetOtpAttempts >= PASSWORD_RESET_MAX_ATTEMPTS) {
        clearPasswordResetOtp(user);
      }
      await user.save();
      return res.status(400).json({ success: false, message: 'Invalid or expired reset code' });
    }

    user.password = newPassword;
    clearPasswordResetOtp(user);
    user.passwordResetOtpLastSentAt = undefined;
    await user.save();

    return res.status(200).json({ success: true, message: 'Password reset successfully. Please sign in.' });
  } catch (error) {
    next(error);
  }
};

exports.getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    let vendor = null;
    if (user.role === 'vendor') {
      vendor = await Vendor.findOne({ user: user._id });
    }
    
    res.status(200).json({
      success: true,
      data: user,
      vendor
    });
  } catch (error) {
    next(error);
  }
};
