exports.notFound = (req, res) => {
  res.status(404).json({
    message: 'Route not found.'
  });
};

exports.errorHandler = (error, req, res, next) => {
  if (error instanceof SyntaxError && error.status === 400 && 'body' in error) {
    res.status(400).json({
      success: false,
      message: 'Invalid JSON in request body.'
    });
    return;
  }

  const statusCode = error.statusCode || 500;
  const details = Array.isArray(error.details) ? error.details : undefined;
  const message = details?.length
    ? details.join(' ')
    : (error.message || 'Internal server error.');

  if (statusCode >= 500) {
    console.error(error);
  }

  res.status(statusCode).json({
    success: false,
    message,
    details
  });
};
