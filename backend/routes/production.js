const express = require('express');
const { getProductionRecommendations, updateProductionAction, updateProductionTarget } = require('../controllers/productionController');
const { protect, authorizeActiveVendor } = require('../middleware/auth');

const router = express.Router();

router.use(protect);
router.use(authorizeActiveVendor);

router.get('/vendor', getProductionRecommendations);
router.put('/:id/action', updateProductionAction);
router.put('/:id/target', updateProductionTarget);

module.exports = router;
