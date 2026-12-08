const errorHandler = (err, req, res, next) => {
  console.error(err.stack);

  const statusCode = err.statusCode
    || (err.name === 'MulterError' ? (err.code === 'LIMIT_FILE_SIZE' ? 413 : 400) : 500);

  res.status(statusCode).json({
    success: false,
    error: err.message || 'Server Error'
  });
};

module.exports = errorHandler;
