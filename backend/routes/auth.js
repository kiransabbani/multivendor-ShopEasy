const express = require('express');
const {
  register,
  login,
  googleLogin,
  googleRegister,
  requestPasswordReset,
  resetPassword,
  getMe
} = require('../controllers/authController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.post('/google', googleLogin);
router.post('/google/register', googleRegister);
router.post('/forgot-password', requestPasswordReset);
router.post('/reset-password', resetPassword);
router.get('/me', protect, getMe);

module.exports = router;
