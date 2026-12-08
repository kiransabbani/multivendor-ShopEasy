const express = require('express');
const { createSubmission, getSubmissions } = require('../controllers/contactController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.post('/', createSubmission);
router.get('/', protect, authorize('admin'), getSubmissions);

module.exports = router;
