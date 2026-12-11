const nodemailer = require('nodemailer');

const isEmailConfigured = () => {
  const port = Number(process.env.SMTP_PORT);
  return Boolean(
    process.env.SMTP_HOST
    && Number.isInteger(port)
    && port > 0
    && process.env.SMTP_USER
    && process.env.SMTP_PASS
  );
};

const sendPasswordResetOtp = async (email, otp) => {
  const port = Number(process.env.SMTP_PORT);
  if (!isEmailConfigured()) {
    const error = new Error('Password reset email is not configured');
    error.statusCode = 503;
    throw error;
  }

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: process.env.SMTP_SECURE === 'true' || port === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 10000
  });

  await transporter.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to: email,
    subject: 'Your ShopEasy password reset code',
    text: `Your ShopEasy password reset code is ${otp}. It expires in 10 minutes.`,
    html: `<p>Your ShopEasy password reset code is:</p><p style="font-size:24px;font-weight:bold;letter-spacing:4px">${otp}</p><p>This code expires in 10 minutes. If you did not request a password reset, ignore this email.</p>`
  });
};

module.exports = { isEmailConfigured, sendPasswordResetOtp };
