class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Wrap async route handlers so rejected promises reach the error handler.
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function notFound(req, res) {
  res.status(404).json({ error: 'Not Found', message: `Route ${req.method} ${req.originalUrl} does not exist` });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const status = err.status || 500;
  if (status >= 500) {
    console.error('[error]', err);
  }
  res.status(status).json({
    error: status >= 500 ? 'Internal Server Error' : 'Request Error',
    // Never leak internal error details (stack traces, DB messages) for 5xx.
    message: status >= 500 ? 'Something went wrong. Please try again later.' : err.message,
  });
}

module.exports = { HttpError, asyncHandler, notFound, errorHandler };
