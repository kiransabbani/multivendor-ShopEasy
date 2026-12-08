const mongoose = require('mongoose');

const getBucket = () => {
  const database = mongoose.connection.db;
  if (!database) {
    throw new Error('MongoDB must be connected before accessing product images');
  }

  return new mongoose.mongo.GridFSBucket(database, { bucketName: 'productImages' });
};

exports.storeProductImages = (files) => Promise.all(files.map((file) => new Promise((resolve, reject) => {
  const bucket = getBucket();
  const uploadStream = bucket.openUploadStream(file.originalname, {
    metadata: { contentType: file.mimetype }
  });

  uploadStream.once('error', reject);
  uploadStream.once('finish', () => resolve(`/api/uploads/products/${uploadStream.id}`));
  uploadStream.end(file.buffer);
})));

exports.getProductImageBucket = getBucket;
