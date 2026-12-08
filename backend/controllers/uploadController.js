const mongoose = require('mongoose');
const { getProductImageBucket } = require('../services/productImageStorage');

exports.getProductImage = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid product image id' });
    }

    const id = new mongoose.Types.ObjectId(req.params.id);
    const bucket = getProductImageBucket();
    const file = await bucket.find({ _id: id }).next();
    if (!file) {
      return res.status(404).json({ success: false, message: 'Product image not found' });
    }

    res.set({
      'Content-Type': file.metadata?.contentType || 'application/octet-stream',
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff'
    });

    const downloadStream = bucket.openDownloadStream(id);
    downloadStream.once('error', (error) => {
      if (res.headersSent) {
        res.destroy(error);
      } else {
        next(error);
      }
    });
    downloadStream.pipe(res);
  } catch (error) {
    next(error);
  }
};
