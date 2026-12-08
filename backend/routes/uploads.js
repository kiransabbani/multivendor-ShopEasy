const express = require('express');
const { getProductImage } = require('../controllers/uploadController');

const router = express.Router();

router.get('/products/:id', getProductImage);

module.exports = router;
