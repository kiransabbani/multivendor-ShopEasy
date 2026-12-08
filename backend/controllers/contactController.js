const ContactSubmission = require('../models/ContactSubmission');

exports.createSubmission = async (req, res, next) => {
  try {
    const { name, email, subject, message } = req.body || {};
    if (typeof name !== 'string' || !name.trim()
      || typeof email !== 'string' || !email.trim()
      || typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and message are required'
      });
    }
    if (subject !== undefined && typeof subject !== 'string') {
      return res.status(400).json({ success: false, message: 'Invalid subject' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
      || name.trim().length > 100
      || (subject && subject.trim().length > 160)
      || message.trim().length > 5000) {
      return res.status(400).json({ success: false, message: 'Please check the message fields and try again' });
    }

    const submission = await ContactSubmission.create({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      subject: typeof subject === 'string' ? subject.trim() : '',
      message: message.trim()
    });

    res.status(201).json({ success: true, data: submission });
  } catch (error) {
    next(error);
  }
};

exports.getSubmissions = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 50));
    const [submissions, total] = await Promise.all([
      ContactSubmission.find().sort('-createdAt').skip((page - 1) * limit).limit(limit),
      ContactSubmission.countDocuments()
    ]);

    res.status(200).json({
      success: true,
      count: submissions.length,
      pagination: { current: page, total: Math.ceil(total / limit) },
      data: submissions
    });
  } catch (error) {
    next(error);
  }
};
