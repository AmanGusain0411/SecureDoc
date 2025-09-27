/**
 * Centralized Error Handling Middleware
 * Provides consistent error responses across the API
 */

class ApiError extends Error {
  constructor(message, statusCode = 500, isOperational = true) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    this.timestamp = new Date().toISOString();
    
    Error.captureStackTrace(this, this.constructor);
  }
}

class ValidationError extends ApiError {
  constructor(message, details = null) {
    super(message, 400);
    this.details = details;
    this.type = 'validation_error';
  }
}

class AuthenticationError extends ApiError {
  constructor(message = 'Authentication required') {
    super(message, 401);
    this.type = 'authentication_error';
  }
}

class AuthorizationError extends ApiError {
  constructor(message = 'Insufficient permissions') {
    super(message, 403);
    this.type = 'authorization_error';
  }
}

class NotFoundError extends ApiError {
  constructor(message = 'Resource not found') {
    super(message, 404);
    this.type = 'not_found_error';
  }
}

class ConflictError extends ApiError {
  constructor(message = 'Resource conflict') {
    super(message, 409);
    this.type = 'conflict_error';
  }
}

class SteganographyError extends ApiError {
  constructor(message) {
    super(message, 422);
    this.type = 'steganography_error';
  }
}

/**
 * Standard API Response Format
 */
class ApiResponse {
  constructor(success, message, data = null, meta = null) {
    this.success = success;
    this.message = message;
    this.timestamp = new Date().toISOString();
    
    if (data !== null) {
      this.data = data;
    }
    
    if (meta !== null) {
      this.meta = meta;
    }
  }

  static success(message, data = null, meta = null) {
    return new ApiResponse(true, message, data, meta);
  }

  static error(message, data = null, meta = null) {
    return new ApiResponse(false, message, data, meta);
  }

  static created(message, data = null) {
    return new ApiResponse(true, message, data, { statusCode: 201 });
  }

  static paginated(message, data, pagination) {
    return new ApiResponse(true, message, data, { pagination });
  }
}

/**
 * Error Handler Middleware
 */
const errorHandler = (error, req, res, next) => {
  let apiError = error;

  // Log error details
  console.error('🚨 Error occurred:', {
    message: error.message,
    stack: error.stack,
    url: req.url,
    method: req.method,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    timestamp: new Date().toISOString()
  });

  // Handle different error types
  if (error.name === 'ValidationError') {
    apiError = new ValidationError(error.message, error.details);
  } else if (error.name === 'CastError') {
    apiError = new ValidationError('Invalid data format');
  } else if (error.code === 11000) {
    apiError = new ConflictError('Duplicate entry found');
  } else if (error.name === 'JsonWebTokenError') {
    apiError = new AuthenticationError('Invalid token');
  } else if (error.name === 'TokenExpiredError') {
    apiError = new AuthenticationError('Token expired');
  } else if (!(error instanceof ApiError)) {
    // Default to 500 for unknown errors
    apiError = new ApiError(
      process.env.NODE_ENV === 'production' 
        ? 'Internal server error' 
        : error.message,
      500,
      false
    );
  }

  // Send error response
  const response = ApiResponse.error(apiError.message, null, {
    error: {
      type: apiError.type || 'api_error',
      statusCode: apiError.statusCode,
      timestamp: apiError.timestamp,
      ...(process.env.NODE_ENV !== 'production' && {
        stack: apiError.stack,
        details: apiError.details
      })
    }
  });

  res.status(apiError.statusCode).json(response);
};

/**
 * 404 Handler Middleware
 */
const notFoundHandler = (req, res) => {
  const response = ApiResponse.error('API endpoint not found', null, {
    error: {
      type: 'not_found_error',
      statusCode: 404,
      path: req.path,
      method: req.method,
      timestamp: new Date().toISOString()
    }
  });
  
  res.status(404).json(response);
};

/**
 * Async Error Handler Wrapper
 */
const asyncHandler = (fn) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

/**
 * Request Validation Helper
 */
const validateRequest = (schema, property = 'body') => {
  return (req, res, next) => {
    try {
      const data = req[property];
      const { error } = schema.validate(data, { abortEarly: false });
      
      if (error) {
        const details = error.details.map(detail => ({
          field: detail.path.join('.'),
          message: detail.message
        }));
        
        throw new ValidationError('Validation failed', details);
      }
      
      next();
    } catch (err) {
      next(err);
    }
  };
};

/**
 * Database Error Handler
 */
const handleDatabaseError = (error) => {
  if (error.code === 'ER_DUP_ENTRY') {
    return new ConflictError('Duplicate entry found');
  } else if (error.code === 'ER_NO_REFERENCED_ROW_2') {
    return new ValidationError('Referenced resource does not exist');
  } else if (error.code === 'ER_ROW_IS_REFERENCED_2') {
    return new ConflictError('Cannot delete resource - it is being referenced');
  } else if (error.code === 'ER_ACCESS_DENIED_ERROR') {
    return new ApiError('Database access denied', 500);
  } else if (error.code === 'ECONNREFUSED') {
    return new ApiError('Database connection failed', 500);
  }
  
  return new ApiError('Database operation failed', 500);
};

module.exports = {
  ApiError,
  ValidationError,
  AuthenticationError,
  AuthorizationError,
  NotFoundError,
  ConflictError,
  SteganographyError,
  ApiResponse,
  errorHandler,
  notFoundHandler,
  asyncHandler,
  validateRequest,
  handleDatabaseError
};


