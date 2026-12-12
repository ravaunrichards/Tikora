export class ServiceError extends Error {
  constructor(code, message, status = 500, options = {}) {
    super(message, options);
    this.name = "ServiceError";
    this.code = code;
    this.status = status;
  }
}

export function toPublicError(error) {
  if (error instanceof ServiceError) {
    return { status: error.status, body: { error: error.message, code: error.code } };
  }
  return {
    status: 500,
    body: { error: "An unexpected server error occurred.", code: "INTERNAL_ERROR" },
  };
}
