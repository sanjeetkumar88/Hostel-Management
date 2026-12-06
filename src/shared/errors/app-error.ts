export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class ValidationError extends AppError {
  constructor(message = "Validation failed", details?: unknown) {
    super(400, "VALIDATION_ERROR", message, details);
  }
}

export class AuthenticationError extends AppError {
  constructor(message = "Authentication required") {
    super(401, "UNAUTHENTICATED", message);
  }
}

export class AuthorizationError extends AppError {
  constructor(message = "You do not have permission to perform this action") {
    super(403, "FORBIDDEN", message);
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Resource not found") {
    super(404, "RESOURCE_NOT_FOUND", message);
  }
}

export class ConflictError extends AppError {
  constructor(code = "DUPLICATE_RESOURCE", message = "Resource conflict") {
    super(409, code, message);
  }
}

export class BusinessRuleError extends AppError {
  constructor(message: string, code = "BUSINESS_RULE_VIOLATION") {
    super(422, code, message);
  }
}

export class ExternalServiceError extends AppError {
  constructor(message = "External provider error") {
    super(502, "EXTERNAL_PROVIDER_ERROR", message);
  }
}

export class RateLimitError extends AppError {
  constructor(
    public readonly retryAfterSeconds: number,
    message = "Too many requests. Please wait before trying again.",
  ) {
    super(429, "RATE_LIMIT_EXCEEDED", message, { retryAfterSeconds });
  }
}
