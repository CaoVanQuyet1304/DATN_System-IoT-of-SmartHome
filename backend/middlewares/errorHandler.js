const { AppError } = require("../utils/appError");

function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    code: "NOT_FOUND",
    message: `Không tìm thấy đường dẫn: ${req.method} ${req.originalUrl}`,
    traceId: `trace-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
  });
}

function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  let statusCode = error.statusCode || 500;
  let responseBody = {
    success: false,
    code: error.code || "INTERNAL_ERROR",
    message: error.message || "Lỗi máy chủ nội bộ",
    details: error.details || null,
    traceId: error.traceId || `trace-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
  };

  // Log error for debugging (chỉ log lỗi server 500)
  if (statusCode === 500) {
    console.error(`[${new Date().toISOString()}] Error 500:`, {
      traceId: responseBody.traceId,
      code: responseBody.code,
      message: error.message,
      stack: error.stack
    });
  }

  return res.status(statusCode).json(responseBody);
}

module.exports = {
  notFoundHandler,
  errorHandler
};
