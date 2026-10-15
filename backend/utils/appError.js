/**
 * Standardized error response format
 */
class AppError extends Error {
  constructor(message, statusCode = 500, code = "INTERNAL_ERROR", details = null) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.traceId = this.generateTraceId();
  }

  generateTraceId() {
    return `trace-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  toJSON() {
    return {
      success: false,
      code: this.code,
      message: this.message,
      details: this.details,
      traceId: this.traceId
    };
  }
}

// Common error constructors
const ErrorTypes = {
  NotFound: (resource = "Resource") => 
    new AppError(`${resource} không tìm thấy`, 404, "NOT_FOUND"),
  
  Unauthorized: () => 
    new AppError("Chưa xác thực", 401, "UNAUTHORIZED"),
  
  Forbidden: () => 
    new AppError("Không đủ quyền", 403, "FORBIDDEN"),
  
  BadRequest: (message) => 
    new AppError(message || "Yêu cầu không hợp lệ", 400, "BAD_REQUEST"),
  
  Conflict: (message) => 
    new AppError(message || "Xung đột dữ liệu", 409, "CONFLICT"),
  
  ValidationError: (message, details) => 
    new AppError(message || "Lỗi xác thực dữ liệu", 422, "VALIDATION_ERROR", details),
  
  InternalError: (message) => 
    new AppError(message || "Lỗi server nội bộ", 500, "INTERNAL_ERROR"),
  
  ServiceUnavailable: (message) => 
    new AppError(message || "Dịch vụ không khả dụng", 503, "SERVICE_UNAVAILABLE"),
  
  DatabaseError: (message) => 
    new AppError(message || "Lỗi cơ sở dữ liệu", 500, "DATABASE_ERROR")
};

module.exports = {
  AppError,
  ErrorTypes
};
