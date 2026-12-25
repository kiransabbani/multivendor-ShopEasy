const express = require('express');
const {
  listQueries,
  createQuery,
  sendMessage,
  updateQueryStatus
} = require('../controllers/productQueryController');
const { protect, authorize, authorizeActiveVendor } = require('../middleware/auth');

const router = express.Router();

router.get('/', protect, authorize('admin', 'vendor'), listQueries);
router.post('/', protect, authorize('vendor'), authorizeActiveVendor, createQuery);
router.post('/:id/messages', protect, authorize('admin', 'vendor'), sendMessage);
router.put('/:id/status', protect, authorize('admin', 'vendor'), updateQueryStatus);

module.exports = router;
